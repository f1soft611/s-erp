import { describe, expect, it } from 'vitest';
import {
  addWidget, defaultLayout, place, resolveLayout, toSaved, type WidgetItem,
} from '../src/pages/dashboard/overview/data/widgetLayout';
import { WIDGET_KEYS } from '../src/pages/dashboard/overview/data/widgetCatalog';

const at = (layout: WidgetItem[]) => Object.fromEntries(layout.map((it) => [it.key, `${it.x},${it.y}`]));

describe('overview widget layout', () => {
  it('places the default widgets as the owner arranged them, without final confirmations', () => {
    expect(at(defaultLayout(WIDGET_KEYS))).toEqual({
      'gw.schedule': '0,0', 'gw.task': '2,0',
      'gw.pending': '0,2', 'gw.draft': '1,2', 'gw.revision': '2,2',
      'gw.todo': '0,3', 'gw.reference': '1,3', 'gw.notice': '2,3',
      'sales.summary': '0,5', 'sales.due': '0,6', 'sales.trend': '1,6',
    });
  });

  it('leaves a default-off widget out until the user adds it, and keeps a saved one', () => {
    expect(at(resolveLayout([], ['gw.pending', 'gw.final']))).toEqual({ 'gw.pending': '0,0' });
    expect(at(resolveLayout([{ key: 'gw.final', x: 1, y: 0, enabled: true }], ['gw.pending', 'gw.final'])))
      .toEqual({ 'gw.final': '1,0', 'gw.pending': '0,0' });
  });

  it('keeps an intentional blank so three medium widgets can share a row', () => {
    let layout = addWidget(defaultLayout(['sales.trend', 'gw.notice', 'gw.reference']), 'gw.final');
    layout = place(layout, 'gw.notice', 1, 2);
    expect(at(layout)).toEqual({
      'sales.trend': '0,0', 'gw.final': '2,0', 'gw.notice': '1,2', 'gw.reference': '0,2',
    });
    layout = place(layout, 'gw.final', 2, 2);
    expect(at(layout)).toEqual({
      'sales.trend': '0,0', 'gw.reference': '0,2', 'gw.notice': '1,2', 'gw.final': '2,2',
    });
  });

  it('swaps widgets of the same size and pushes others down', () => {
    const layout = defaultLayout(['gw.pending', 'gw.draft', 'sales.trend']);
    expect(at(place(layout, 'gw.pending', 1, 0))).toMatchObject({ 'gw.pending': '1,0', 'gw.draft': '0,0' });
    expect(at(place(layout, 'sales.trend', 0, 0))).toEqual({
      'sales.trend': '0,0', 'gw.pending': '0,2', 'gw.draft': '1,2',
    });
  });

  it('clamps a widget inside the three columns', () => {
    expect(at(place(defaultLayout(['sales.trend']), 'sales.trend', 9, -3))).toEqual({ 'sales.trend': '1,0' });
  });

  it('repairs overlapping saved positions and hides disabled or forbidden widgets', () => {
    const layout = resolveLayout([
      { key: 'sales.trend', x: 2, y: 0, enabled: true },
      { key: 'gw.notice', x: 1, y: 0, enabled: true },
      { key: 'gw.pending', x: 0, y: 0, enabled: false },
      { key: 'sales.due', x: 0, y: 0, enabled: true },
      { key: 'removed.widget', x: 0, y: 0, enabled: true },
    ], ['gw.pending', 'sales.trend', 'gw.notice', 'gw.draft']);
    expect(layout.map((it) => it.key).sort()).toEqual(['gw.draft', 'gw.notice', 'sales.trend']);
    expect(at(layout)).toMatchObject({ 'gw.notice': '1,0', 'sales.trend': '1,2', 'gw.draft': '0,0' });
  });

  it('adds a widget to the first place it fits', () => {
    expect(at(addWidget(defaultLayout(['gw.pending', 'gw.revision']), 'gw.draft'))).toMatchObject({
      'gw.draft': '2,0',
    });
  });

  it('saves disabled widgets and preserves rows the user can no longer see', () => {
    const hidden = { key: 'sales.due', x: 2, y: 4, enabled: true };
    expect(toSaved(defaultLayout(['gw.pending']), [hidden], ['gw.pending', 'gw.draft'])).toEqual([
      { key: 'gw.pending', x: 0, y: 0, enabled: true },
      { key: 'gw.draft', x: 0, y: 0, enabled: false },
      hidden,
    ]);
  });
});
