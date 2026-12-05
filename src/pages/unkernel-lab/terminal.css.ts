import type { APIRoute } from 'astro';
import postcss from 'postcss';
import upstream from '@wterm/dom/css?raw';

// Keep upstream's layout, selection and cursor rules, but use the site palette
// instead of shipping WTerm's built-in themes.
export const GET: APIRoute = () => {
  const css = postcss.parse(upstream);
  const ansi = ['surface', 'accent', 'eng', 'work', 'accent', 'life', 'eng', 'text',
    'muted', 'accent', 'eng', 'work', 'accent', 'life', 'eng', 'text'];
  css.walkRules((rule) => {
    if (rule.selector.startsWith('.wterm.theme-')) rule.remove();
  });
  css.walkDecls((decl) => {
    const index = /^--term-color-(\d+)$/.exec(decl.prop);
    const role = index ? ansi[Number(index[1])]
      : { '--term-fg': 'text', '--term-bg': 'bg', '--term-cursor': 'accent' }[decl.prop];
    if (role) decl.value = `rgb(var(--${role}))`;
    decl.value = decl.value
      .replace('rgba(0, 0, 0, 0.4)', 'rgb(var(--scrim) / 40%)')
      .replace('rgb(255 200 0 / 25%)', 'rgb(var(--accent) / 25%)')
      .replace('rgb(255 150 0 / 40%)', 'rgb(var(--accent) / 40%)')
      .replace('#ffb000', 'rgb(var(--accent))')
      .replace('rgb(80 140 255 / 30%)', 'rgb(var(--accent) / 30%)')
      .replace('rgba(86, 156, 214, 0.3)', 'rgb(var(--accent) / 30%)');
  });
  return new Response(css.toString(), { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
};
