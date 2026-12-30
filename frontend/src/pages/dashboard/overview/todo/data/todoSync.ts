/** 할 일을 바꾼 화면이 같은 창의 다른 할 일 화면(위젯·일정)에 알린다. */
const CHANGED = 's-erp:todos-changed';

export const notifyTodosChanged = (source: object) => {
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: source }));
};

export function onTodosChanged(self: object, handler: () => void) {
  const listen = (event: Event) => { if ((event as CustomEvent).detail !== self) handler(); };
  window.addEventListener(CHANGED, listen);
  return () => window.removeEventListener(CHANGED, listen);
}
