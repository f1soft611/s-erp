export type WidgetSize = 'small' | 'medium' | 'wide' | 'full';
export type WidgetPermission = 'canReadApprovals' | 'canReadNotices' | 'canReadSales';

/** 크기별 [가로 칸, 세로 칸]. 격자는 3칸이다. */
export const WIDGET_SPAN: Record<WidgetSize, [number, number]> = {
  small: [1, 1], medium: [1, 2], wide: [2, 2], full: [3, 1],
};
export const WIDGET_SIZE_LABEL: Record<WidgetSize, string> = {
  small: '소', medium: '중', wide: '와이드', full: '전체',
};

/** 키는 저장 데이터의 식별자라 바꾸지 않는다. 배열 순서가 기본 배치 순서다(빈자리부터 채운다). */
export const WIDGETS = [
  // 메뉴 권한 없이 로그인 사용자 모두에게 제공한다.
  { key: 'gw.schedule', group: '그룹웨어', title: '내 일정', size: 'wide', permission: null },
  { key: 'gw.task', group: '그룹웨어', title: '내 할 일', size: 'medium', permission: null },
  { key: 'gw.pending', group: '그룹웨어', title: '내가 처리할 결재', size: 'small', permission: 'canReadApprovals' },
  { key: 'gw.draft', group: '그룹웨어', title: '내 임시저장', size: 'small', permission: 'canReadApprovals' },
  { key: 'gw.revision', group: '그룹웨어', title: '내 보완 필요', size: 'small', permission: 'canReadApprovals' },
  { key: 'gw.todo', group: '그룹웨어', title: '지금 결재할 업무', size: 'medium', permission: 'canReadApprovals' },
  { key: 'gw.reference', group: '그룹웨어', title: '내가 확인할 문서', size: 'medium', permission: 'canReadApprovals' },
  { key: 'gw.notice', group: '그룹웨어', title: '최근 공지', size: 'medium', permission: 'canReadNotices' },
  { key: 'sales.summary', group: '영업', title: '기준월 수주 요약', size: 'full', permission: 'canReadSales' },
  { key: 'sales.due', group: '영업', title: '다가오는 납기', size: 'medium', permission: 'canReadSales' },
  { key: 'sales.trend', group: '영업', title: '수주 흐름', size: 'wide', permission: 'canReadSales' },
  // 기본 배치에는 넣지 않고 위젯 설정에서 추가한다.
  { key: 'gw.final', group: '그룹웨어', title: '내가 최종 확인할 문서', size: 'medium', permission: 'canReadApprovals', defaultOff: true },
] as const satisfies readonly {
  key: string; group: string; title: string; size: WidgetSize; permission: WidgetPermission | null; defaultOff?: boolean;
}[];

export type WidgetKey = (typeof WIDGETS)[number]['key'];
export const WIDGET_KEYS: WidgetKey[] = WIDGETS.map((widget) => widget.key);
export const SALES_WIDGET_KEYS: WidgetKey[] = WIDGETS
  .filter((widget) => widget.permission === 'canReadSales').map((widget) => widget.key);
export const widgetOf = (key: WidgetKey) => WIDGETS.find((widget) => widget.key === key)!;
/** 사용자가 직접 추가하기 전에는 배치에 넣지 않는다. */
export const isDefaultOff = (key: WidgetKey) => 'defaultOff' in widgetOf(key);
