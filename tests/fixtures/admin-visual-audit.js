// Runs in the browser against rendered content, independent of component classes.
export function auditAdminText() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const color = value => { context.clearRect(0, 0, 1, 1); context.fillStyle = value; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data]; };
  const blend = (front, back) => front.slice(0, 3).map((v, i) => v * front[3] / 255 + back[i] * (1 - front[3] / 255));
  const luminance = rgb => rgb.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const issues = [], unnamed = [], brokenButtons = [];
  const root = document.querySelector(".admin-main");
  for (const el of root.querySelectorAll("*")) {
    const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
    if (!rect.width || !rect.height || style.visibility === "hidden" || el.closest('[aria-hidden="true"], :disabled, .sr-only')) continue;
    if (el.matches("input, select, textarea") && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby") && ![...(el.labels || [])].some(l => l.textContent.trim())) unnamed.push(el.outerHTML.slice(0, 180));
    const text = [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent.trim()).join(" ");
    if (el.closest("button") && !el.closest(":disabled") && style.textOverflow !== "ellipsis") {
      for (const node of [...el.childNodes].filter(n => n.nodeType === Node.TEXT_NODE)) {
        for (const match of node.textContent.matchAll(/[A-Za-z]{3,}/g)) {
          const range = document.createRange();
          range.setStart(node, match.index); range.setEnd(node, match.index + match[0].length);
          if (range.getClientRects().length > 1) brokenButtons.push(match[0]);
        }
      }
    }
    if (!text || el.closest("svg, video, option, select, button:disabled")) continue;
    const chain = []; let current = el, faded = false;
    while (current) { const s = getComputedStyle(current); if (Number(s.opacity) < .95) faded = true; chain.push(color(s.backgroundColor)); current = current.parentElement; }
    if (faded) continue;
    let background = [255, 255, 255];
    for (const layer of chain.reverse()) background = blend(layer, background);
    const foreground = blend(color(style.color), background);
    const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    const ratio = (light + .05) / (dark + .05);
    const size = parseFloat(style.fontSize), large = size >= 24 || size >= 18.66 && Number(style.fontWeight) >= 700;
    if (ratio < (large ? 3 : 4.5) - .05) issues.push({ text: text.slice(0, 65), ratio: +ratio.toFixed(2), color: style.color, background: background.map(Math.round), tag: el.tagName });
  }
  return { issues, unnamed, brokenButtons };
}
