import { isDefaultOff, WIDGET_SPAN, widgetOf, type WidgetKey } from './widgetCatalog';

export type WidgetItem = { key: WidgetKey; x: number; y: number };
export type SavedWidget = { key: string; x: number; y: number; enabled: boolean };

export const WIDGET_COLUMNS = 3;

export const spanOf = (key: WidgetKey) => WIDGET_SPAN[widgetOf(key).size];
export const byPosition = (a: { x: number; y: number }, b: { x: number; y: number }) => a.y - b.y || a.x - b.x;

function hit(a: WidgetItem, b: WidgetItem) {
  const [aw, ah] = spanOf(a.key);
  const [bw, bh] = spanOf(b.key);
  return a.x < b.x + bw && b.x < a.x + aw && a.y < b.y + bh && b.y < a.y + ah;
}

const free = (item: WidgetItem, others: WidgetItem[]) =>
  item.x + spanOf(item.key)[0] <= WIDGET_COLUMNS && !others.some((other) => hit(item, other));

const clamp = ({ key, x, y }: WidgetItem): WidgetItem => ({
  key, x: Math.min(Math.max(x, 0), WIDGET_COLUMNS - spanOf(key)[0]), y: Math.max(y, 0),
});

/** 겹치면 같은 열에서 아래로 민다. */
function pushDown(placed: WidgetItem[], item: WidgetItem) {
  const next = clamp(item);
  while (!free(next, placed)) next.y += 1;
  return [...placed, next];
}

/** 아무 위젯도 없는 줄만 없앤다. 일부러 남긴 빈칸은 유지한다. */
export function trimRows(layout: WidgetItem[]): WidgetItem[] {
  const used = new Set(layout.flatMap((item) =>
    Array.from({ length: spanOf(item.key)[1] }, (_, row) => item.y + row)));
  return layout.map((item) => ({ ...item, y: [...used].filter((row) => row < item.y).length }));
}

/** 처음 들어갈 수 있는 자리에 놓는다. */
export function addWidget(layout: WidgetItem[], key: WidgetKey): WidgetItem[] {
  for (let y = 0; ; y += 1) {
    for (let x = 0; x < WIDGET_COLUMNS; x += 1) {
      if (free({ key, x, y }, layout)) return [...layout, { key, x, y }];
    }
  }
}

export const defaultLayout = (available: WidgetKey[]) =>
  available.filter((key) => !isDefaultOff(key)).reduce<WidgetItem[]>(addWidget, []);

/** 크기가 같은 위젯 하나와 겹치면 자리를 맞바꾸고, 그 밖에는 겹치는 위젯을 아래로 민다. */
export function place(layout: WidgetItem[], key: WidgetKey, x: number, y: number): WidgetItem[] {
  const origin = layout.find((item) => item.key === key);
  if (!origin) return layout;
  const moved = clamp({ key, x, y });
  const others = layout.filter((item) => item.key !== key).sort(byPosition);
  const hits = others.filter((item) => hit(item, moved));
  if (hits.length === 1 && widgetOf(hits[0].key).size === widgetOf(key).size) {
    const swapped = { key: hits[0].key, x: origin.x, y: origin.y };
    const rest = others.filter((item) => item !== hits[0]);
    if (free(swapped, [moved, ...rest])) return trimRows([moved, swapped, ...rest]);
  }
  return trimRows(others.reduce(pushDown, [moved]));
}

/** 저장 값을 지금 권한에 맞는 배치로 바꾼다. 저장 값이 없는 위젯은 빈자리에 넣는다. */
export function resolveLayout(saved: SavedWidget[], available: WidgetKey[]): WidgetItem[] {
  const isAvailable = (key: string): key is WidgetKey => (available as string[]).includes(key);
  const placed = saved
    .flatMap(({ key, x, y, enabled }) => (enabled && isAvailable(key) ? [{ key, x, y }] : []))
    .sort(byPosition)
    .reduce<WidgetItem[]>(pushDown, []);
  const added = available.filter((key) => !isDefaultOff(key) && !saved.some((row) => row.key === key));
  return trimRows(added.reduce(addWidget, placed));
}

/** 꺼진 위젯은 enabled=false로, 지금 볼 수 없는 위젯의 저장 값은 그대로 보낸다. */
export function toSaved(layout: WidgetItem[], saved: SavedWidget[], available: WidgetKey[]): SavedWidget[] {
  const enabled = [...layout].sort(byPosition).map((item) => ({ ...item, enabled: true }));
  const disabled = available
    .filter((key) => !layout.some((item) => item.key === key))
    .map((key) => ({ key, x: 0, y: 0, enabled: false }));
  return [...enabled, ...disabled, ...saved.filter((row) => !(available as string[]).includes(row.key))];
}
