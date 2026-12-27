import { describe, expect, it } from 'vitest';
import { setPanelOpen } from '../panel';

describe('record results panel open/close', () => {
  it('marks the panel open and removes inert so its controls are reachable', () => {
    const panel = document.createElement('div');
    panel.setAttribute('inert', '');
    setPanelOpen(panel, true);
    expect(panel.classList.contains('on')).toBe(true);
    expect(panel.hasAttribute('inert')).toBe(false);
  });

  it('collapses the panel and makes it inert so hidden controls leave the tab order and a11y tree', () => {
    const panel = document.createElement('div');
    panel.classList.add('on');
    setPanelOpen(panel, false);
    expect(panel.classList.contains('on')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(true);
  });

  it('is idempotent, so re-rendering an unchanged selection cannot drop the guard', () => {
    const panel = document.createElement('div');
    setPanelOpen(panel, false);
    setPanelOpen(panel, false);
    expect(panel.hasAttribute('inert')).toBe(true);
    setPanelOpen(panel, true);
    setPanelOpen(panel, true);
    expect(panel.hasAttribute('inert')).toBe(false);
  });
});
