import { test, expect } from "@playwright/test";

async function fixture(page, path) {
  const user = { id: '507f1f77bcf86cd799439011', name: 'Reader', username: 'reader', role: 'fan', onboarding: { status: 'completed' } };
  const requests = [];
  await page.addInitScript(value => localStorage.setItem('onlyme_cached_user', JSON.stringify(value)), user);
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    let data = { items: [], pagination: { page: 1, pages: 1, hasMore: false }, unreadCount: 0, count: 0 };
    if (url.pathname.endsWith('/auth/me')) data = { user };
    if (/\/profiles?\/me$/.test(url.pathname)) data = { user, profile: { ...user, city: 'Colombo' } };
    if (path === '/discover' && url.pathname.endsWith('/discover') && url.searchParams.get('view') === 'slides') {
      requests.push(Object.fromEntries(url.searchParams));
      const second = Boolean(url.searchParams.get('cursor'));
      const people = second ? [{ id: 'third', name: 'Third', status: '' }] : [{ id: 'first', name: 'First ranked', status: '' }, { id: 'second', name: 'Second live', status: 'At seen' }];
      data = { recommendations: people.map(person => ({ id: `discover:${person.id}`, creator: { ...person, username: person.id }, recommendationBatchId: '507f1f77bcf86cd799439099' })), following: [], pagination: { batchId: '507f1f77bcf86cd799439099', nextCursor: second ? null : '8', hasMore: !second } };
    }
    if (url.pathname.endsWith('/posts') || url.pathname.endsWith('/publications/seen')) {
      requests.push(Object.fromEntries(url.searchParams));
      const pageNumber = Number(url.searchParams.get('page') || 1);
      const token = url.searchParams.get('refreshToken');
      const id = `507f1f77bcf86cd7994390${pageNumber === 1 ? '12' : '13'}`;
      const item = path === '/seen' ? { id, kind: 'WORLD', title: `Recommended ${pageNumber}`, creator: { name: 'Author' } } : { id, text: `Recommended note ${pageNumber}`, author: { id: '507f1f77bcf86cd799439022', name: 'Author', username: 'author' }, comments: [], media: [], publishedAt: new Date().toISOString() };
      data = { items: [item], recommendation: { batchId: token }, pagination: { page: pageNumber, pages: 2, total: 2, hasMore: pageNumber < 2 } };
    }
    await route.fulfill({ json: { success: true, data } });
  });
  await page.goto(path);
  await expect.poll(() => path === '/discover' ? requests.length > 0 : requests.some(request => request.page === '1')).toBe(true);
  return requests;
}

test('Seen uses recommendations with fast payloads, keeps the token while paging and rotates it on pull refresh', async ({ page }) => {
  const requests = await fixture(page, '/seen');
  await expect.poll(() => requests.some(request => request.page === '2')).toBe(true);
  expect(requests[0]).toMatchObject({ fast: '1', recommend: '1' });
  const firstToken = requests[0].refreshToken;
  expect(requests.find(request => request.page === '2').refreshToken).toBe(firstToken);
  await page.locator('.social-center-scroll').evaluate(node => { node.scrollTop = 0; });
  const feed = page.locator('.seen-prototype-page');
  await feed.dispatchEvent('touchstart', { touches: [{ identifier: 0, clientX: 100, clientY: 100 }] });
  await feed.dispatchEvent('touchmove', { touches: [{ identifier: 0, clientX: 100, clientY: 200 }] });
  await expect(feed).toContainText('Release');
  await feed.dispatchEvent('touchend', { touches: [] });
  await expect.poll(() => requests.some(request => request.page === '1' && request.refreshToken !== firstToken)).toBe(true);
});

test('Wall defaults to recommendations and Refresh starts from page one with a new token', async ({ page }) => {
  const requests = await fixture(page, '/wall');
  expect(requests[0]).toMatchObject({ recommend: '1', sort: 'popular' });
  const token = requests[0].refreshToken;
  const refresh = page.getByRole('button', { name: 'Refresh Wall recommendations' });
  await expect(refresh).toBeEnabled();
  await refresh.click();
  await expect.poll(() => requests.some(request => request.page === '1' && request.refreshToken !== token)).toBe(true);
});

test('Discover preserves server order, keeps its ranking token for more people and rotates it on refresh', async ({ page }) => {
  const requests = await fixture(page, '/discover');
  const cards = page.locator('.discover-orb-card');
  await expect(cards.nth(0)).toHaveAttribute('aria-label', /First ranked/);
  await expect(cards.nth(1)).toHaveAttribute('aria-label', /Second live/);
  const firstToken = requests[0].refreshToken;
  expect(firstToken).toBeTruthy();
  await page.locator('.discover-orb-page').evaluate(node => node.scrollIntoView({ block: 'end' }));
  await expect.poll(() => requests.some(request => request.cursor === '8')).toBe(true);
  expect(requests.find(request => request.cursor === '8').refreshToken).toBe(firstToken);
  await page.locator('.social-center-scroll').evaluate(node => { node.scrollTop = 0; });
  const feed = page.locator('.discover-orb-page');
  await feed.dispatchEvent('touchstart', { touches: [{ identifier: 0, clientX: 100, clientY: 100 }] });
  await feed.dispatchEvent('touchmove', { touches: [{ identifier: 0, clientX: 100, clientY: 200 }] });
  await expect(feed).toContainText('Release');
  await feed.dispatchEvent('touchend', { touches: [] });
  await expect.poll(() => requests.some(request => !request.cursor && request.refreshToken !== firstToken)).toBe(true);
});
