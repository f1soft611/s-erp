/** 메뉴 경로를 새 브라우저 창(탭)으로 연다. 새 창이 기존 창 객체에 접근하지 못하도록 noopener를 쓴다. */
export const openMenuInNewWindow = (path: string): void => {
  window.open(path, '_blank', 'noopener');
};
