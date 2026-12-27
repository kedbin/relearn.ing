/**
 * Opens/closes the results panel. The collapsed panel is clipped to zero height and
 * transparent, but its links and buttons would otherwise stay in the tab order and the
 * accessibility tree — keyboard focus would disappear into invisible controls (reproduced
 * in Chrome and Firefox: Tab from the plot lands on the invisible "Open in journal" link
 * and Clear button before any selection exists). `inert` removes the whole subtree from
 * both while closed; callers refocus the plot when a selection is cleared.
 */
export function setPanelOpen(panel: HTMLElement, open: boolean): void {
  panel.classList.toggle('on', open);
  panel.toggleAttribute('inert', !open);
}
