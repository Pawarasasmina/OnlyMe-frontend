# Admin UI revamp

The admin shell now owns an isolated dark blue theme (default) and a matching white/blue light theme. The persistent header switch saves the choice in `onlyme-admin-theme`. The colors follow the app's blue palette, and typography uses the same Apple/system font stack.

`src/styles/adminTheme.css` supplies shared tokens, mesh backgrounds, surfaces, controls, status colors, table styling, loading states, dialogs, and responsive behavior. Its scoped utility bridge applies these tokens to existing admin feature pages and shared components without changing their API calls or permissions. `node scripts/build-admin-palette.cjs` regenerates that bridge after new utility colors are added; edit the handwritten styles above the generated marker.

Analytics use theme-aware series colors, gradient area fills, and accessible chart names. Typography follows a consistent heading scale, uses readable metadata sizes and tabular numerals, and avoids excessive weight. Mobile layouts preserve useful two-column pairs, stack larger fixed grids, and keep wide tables in scrollable containers.

Navigation and dialogs use eased motion with reduced-motion support. Mobile navigation and confirmation prompts lock background scrolling, contain keyboard focus, dismiss with Escape, and restore focus. Closed mobile navigation is hidden from keyboard navigation. `AdminModal` extends the same behavior to verification/content decisions, the gift editor, payout drawer, document viewer and chapter preview. It preserves the admin theme through a portal and dismisses only the top dialog when confirmations are nested. Missing filter names and icon-button labels were added, and nested page main landmarks were removed. Failed alert-settings and governance loads now display an error and retry control.

Validation commands:

```
npm.cmd run build
npx.cmd playwright test --config playwright.admin-theme.config.js
npx.cmd playwright test --config playwright.admin-review.config.js
npx.cmd playwright test --config playwright.admin-controls.config.js
npx.cmd playwright test --config playwright.admin-tables.config.js
npx.cmd eslint src/layouts/AdminLayout.jsx src/components/admin/AdminDialogProvider.jsx src/pages/admin/AdminAnalyticsPage.jsx scripts/build-admin-palette.cjs tests/admin-theme.spec.js tests/fixtures/admin-theme.jsx playwright.admin-theme.config.js
```

Browser coverage includes theme persistence, themed prompts, focus containment/restoration, Escape, navigation, nested dialogs, and overflow. The successful-response suite imports every one of the 49 admin page files, supplies synthetic responses (representative populated dashboards, charts, users, reports, payouts and content previews; other queues use empty fixtures), and checks both themes at 320, 390, 768 and 1440 pixels. It also checks visible control names, rendered text contrast and broken button labels in both themes at desktop width. The analytics toolbar wraps its actions independently from the heading so export labels remain readable. A separate mobile sweep exercises unavailable APIs. Screenshots are emitted under `test-results/`.

No application database was accessed during this follow-up review. Normal login updates admin login/audit records, so the supplied credentials were not used. The review fixtures intercept all API traffic, block non-GET calls, and abort external asset requests. These checks do not certify every possible real record or live administrative mutation. Live-session review would require a session and read paths confirmed to have no database side effects.

Production build passes with existing chunk-size/static-import warnings. Targeted ESLint has no errors (Fast Refresh warnings remain). Repository-wide lint reports existing errors in unrelated test scripts and tests; those files are outside this change.

The mobile API-error sweep passed for all 49 admin page files. The three viewport interaction checks and two secondary-dialog/nested-confirmation checks also passed. The successful-response suite covers 392 page/theme/viewport combinations. Changed files pass ESLint with existing warnings; the production build passes.

The subsequent screenshot review exposed a gap in that initial coverage: it did not inspect open native select menus. `AdminSelect` now replaces 45 select controls across 27 admin/financial files. The visible control opens a themed, spring-animated desktop popover or a mobile sheet with a handle, Done action, selected checkmark and blurred backdrop. A hidden native select preserves actual form values, change events and validation. Menus support arrows, Home/End, typeahead, Escape, disabled options and option groups. Reduced-motion preferences are respected. Raw uppercase enum labels are formatted for display without changing API values. Shared checkbox/radio styling and a stronger focus selector remove native grey boxes and the historical orange focus ring. The business review controls and the other major view tabs use a shared segmented style.

Seven focused control tests cover dark/light popovers and sheets at 320, 390 and 1440 pixels, real filter-query values, form submission/validation, disabled options and nested Escape. They use synthetic records and intercept every API request. These tests supplement the page-layout checks; passing layout checks alone is not proof that every interaction matches the intended design.

The table follow-up replaces all 17 table definitions in 15 admin files with `AdminTable`. Desktop columns use intrinsic sizing, no character-level wrapping, bounded long text, single-line headers/badges/dates/actions, horizontal scroll hints, and pinned identity/action columns on larger screens. Below 768px, the same row values become labeled cards: primary fields and actions remain visible, and secondary metadata is available under an expandable details section. Users retain per-row selection, select-all and the existing bulk controls. Its mobile toolbar uses paired profile/data filters and a full-width role control. Identity/creator verification uses compact two-column summaries and filters on mobile. No services, permissions, database records or mutation payloads are changed.

The table suite exercises populated Users, both verification entry points, payouts and money overview at 320, 390, 768, 1440 and 1920 pixels in both themes, plus mobile selection and bulk-control visibility. Long names/emails, REAL/SEED/TEST labels, suspended accounts and changes-requested verification records are included. All records are synthetic and write requests remain blocked.

The Safety Center mobile follow-up replaces its tall one-column summary with a compact 2×2 metric grid, an icon refresh action next to the title, smaller header spacing, horizontally scrollable report-type filters and paired status/priority filters. Report rows keep their deadline beside the report text. The first queued report is visible in the initial 393×852 viewport. Other numeric summary grids are explicitly marked with `admin-metric-grid` so they use two compact columns on phones without changing ordinary form/detail grids. The summary suite checks populated queue placement and header/card sizes, both themes, six widths including 320, 393 and 1280 pixels, and summary columns on eight other pages. No report is acknowledged or updated by these checks.
