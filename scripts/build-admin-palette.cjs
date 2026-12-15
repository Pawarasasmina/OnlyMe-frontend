const fs = require('fs');
const path = require('path');
const roots = ['src/pages/admin', 'src/components/admin', 'src/components/financial', 'src/layouts'];
const files = roots.flatMap(root => fs.readdirSync(root).filter(f => /\.jsx$/.test(f)).map(f => path.join(root, f)));
const source = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');
const tokens = new Set(source.match(/(?:[a-z-]+:)*(?:bg|text|border|divide|ring|from|via|to|placeholder:text)-(?:white|black|(?:slate|gray|zinc|neutral|stone|orange|blue|indigo|sky|cyan|teal|emerald|green|red|rose|pink|amber|yellow|violet|purple)-\d{2,3})(?:\/\d+)?/g));
const escape = s => s.replace(/[^a-zA-Z0-9_-]/g, c => '\\' + c);
let css = '\n/* Legacy utility bridge: all admin feature surfaces consume the theme tokens. */\n';
for (const token of [...tokens].sort()) {
  const parts = token.split(':'); const utility = parts.pop();
  if (parts.some(p => !['hover','focus','focus-visible','disabled','group-hover','placeholder'].includes(p))) continue;
  const m = utility.match(/^(bg|text|border|divide|ring|from|via|to)-(.+)$/); if (!m) continue;
  const [, kind, color] = m; const [base, opacity] = color.split('/');
  // Preserve scrims and media overlays, which need opacity and white text.
  if (opacity && ['bg'].includes(kind) && /(?:slate-9|black)/.test(base)) continue;
  const shade = +(base.match(/\d+/)?.[0] || 0);
  const neutral = /^(slate|gray|zinc|neutral|stone)/.test(base);
  const brand = /^(orange|blue|indigo|sky)/.test(base);
  let value;
  if (base === 'white') value = kind === 'text' ? 'var(--admin-text)' : 'var(--admin-surface)';
  else if (base === 'black') value = kind === 'text' ? 'var(--admin-text)' : 'var(--admin-bg)';
  else if (neutral) value = kind === 'text' ? (shade >= 700 ? 'var(--admin-text)' : 'var(--admin-muted)') : ['border','divide','ring'].includes(kind) ? 'var(--admin-border)' : shade >= 100 ? 'var(--admin-raised)' : 'var(--admin-surface)';
  else if (brand) value = kind === 'text' ? 'var(--admin-accent)' : ['border','ring'].includes(kind) ? 'var(--admin-border)' : shade >= 400 ? 'var(--admin-primary)' : 'var(--admin-accent-soft)';
  else {
    const tone = /^(red|rose|pink)/.test(base) ? 'danger' : /^(amber|yellow)/.test(base) ? 'warning' : /^(green|emerald|teal)/.test(base) ? 'success' : /^(cyan)/.test(base) ? 'cyan' : 'violet';
    value = `var(--admin-${tone}${kind === 'text' || (kind === 'bg' && shade >= 400) ? '' : '-soft'})`;
  }
  if (opacity) value = `color-mix(in srgb, ${value} ${opacity}%, transparent)`;
  let selector = '.admin-shell .' + escape(token);
  if (parts.includes('group-hover')) selector = '.admin-shell .group:hover .' + escape(token);
  for (const pseudo of parts.filter(p => p !== 'group-hover')) selector += pseudo === 'placeholder' ? '::placeholder' : ':' + pseudo;
  if (kind === 'divide') selector += ' > :not([hidden]) ~ :not([hidden])';
  // Tailwind's via utility embeds its color directly in gradient-stops; a
  // gradient-via variable alone does not replace the original white stop.
  if (kind === 'via') {
    css += `${selector} { --tw-gradient-stops: var(--tw-gradient-from), ${value}, var(--tw-gradient-to) !important; }\n`;
    continue;
  }
  const property = {bg:'background-color',text:'color',border:'border-color',divide:'border-color',ring:'--tw-ring-color',from:'--tw-gradient-from',via:'--tw-gradient-via',to:'--tw-gradient-to'}[kind];
  css += `${selector} { ${property}: ${value} !important; }\n`;
}
for (const token of [...tokens].filter(t => /^bg-(?:(?:slate|gray|zinc|neutral|stone|orange|blue|indigo|sky|red|rose|pink|amber|yellow|green|emerald|teal|violet|purple|cyan)-(?:[4-9]\d\d|950))$/.test(t))) {
  const neutral = /^bg-(slate|gray|zinc|neutral|stone)-/.test(token);
  const target = neutral ? ':is(button, a, span)' : '';
  css += `.admin-shell ${target}.${escape(token)}.text-white { ${neutral ? 'background-color: var(--admin-primary) !important; ' : ''}color: var(--admin-on-primary) !important; }\n`;
}
const stylesheet = 'src/styles/adminTheme.css';
const existing = fs.readFileSync(stylesheet, 'utf8').split('/* Legacy utility bridge:')[0].trimEnd();
fs.writeFileSync(stylesheet, existing + '\n' + css);
