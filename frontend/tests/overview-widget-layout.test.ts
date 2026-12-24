import { describe, expect, it } from 'vitest';
import {
  addWidget, defaultLayout, place, resolveLayout, toSaved, type WidgetItem,
} from '../src/pages/dashboard/overview/data/widgetLayout';
import { WIDGET_KEYS } from '../src/pages/dashboard/overview/data/widgetCatalog';

const at = (layout: WidgetItem[]) => Object.fromEntries(layout.map((it) => [it.key, `${it.x},${it.y}`]));

describe('overview widget layout', () => {
  it('places the default widgets in catalog order without overlaps', () => {
    expect(at(defaultLayout(WIDGET_KEYS))).toEqual({
      'gw.pending': '0,0', 'gw.draft': '1,0', 'gw.revision': '2,0', 'gw.todo': '0,1', 'gw.notice': '2,1',
      'gw.reference': '0,3', 'gw.final': '1,3', 'sales.due': '2,3', 'sales.summary': '0,5', 'sales.trend': '0,6',
    });
  });

  it('keeps an intentional blank so three medium widgets can share a row', () => {
    let layout = defaultLayout(['gw.todo', 'gw.notice', 'gw.reference', 'gw.final']);
    layout = place(layout, 'gw.notice', 1, 2);
    expect(at(layout)).toEqual({
      'gw.todo': '0,0', 'gw.final': '2,0', 'gw.notice': '1,2', 'gw.reference': '0,2',
    });
    layout = place(layout, 'gw.final', 2, 2);
    expect(at(layout)).toEqual({
      'gw.todo': '0,0', 'gw.reference': '0,2', 'gw.notice': '1,2', 'gw.final': '2,2',
    });
  });

  it('swaps widgets of the same size and pushes others down', () => {
    const layout = defaultLayout(['gw.pending', 'gw.draft', 'gw.todo']);
    expect(at(place(layout, 'gw.pending', 1, 0))).toMatchObject({ 'gw.pending': '1,0', 'gw.draft': '0,0' });
    expect(at(place(layout, 'gw.todo', 0, 0))).toEqual({
      'gw.todo': '0,0', 'gw.pending': '0,2', 'gw.draft': '1,2',
    });
  });

  it('clamps a widget inside the three columns', () => {
    expect(at(place(defaultLayout(['gw.todo']), 'gw.todo', 9, -3))).toEqual({ 'gw.todo': '1,0' });
  });

  it('repairs overlapping saved positions and hides disabled or forbidden widgets', () => {
    const layout = resolveLayout([
      { key: 'gw.todo', x: 2, y: 0, enabled: true },
      { key: 'gw.notice', x: 1, y: 0, enabled: true },
      { key: 'gw.pending', x: 0, y: 0, enabled: false },
      { key: 'sales.due', x: 0, y: 0, enabled: true },
      { key: 'removed.widget', x: 0, y: 0, enabled: true },
    ], ['gw.pending', 'gw.todo', 'gw.notice', 'gw.draft']);
    expect(layout.map((it) => it.key).sort()).toEqual(['gw.draft', 'gw.notice', 'gw.todo']);
    expect(at(layout)).toMatchObject({ 'gw.notice': '1,0', 'gw.todo': '1,2', 'gw.draft': '0,0' });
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
