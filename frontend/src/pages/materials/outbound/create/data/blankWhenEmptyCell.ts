import { getCellDisplayValue, type F1GridCellRenderContext } from '../../../../../shared/components/f1-grid';

/**
 * 값이 없는(null) 숫자 칸을 0이 아니라 빈 칸으로 그린다. 그리드 숫자 서식은 null을 0으로 표시하므로
 * "재고 연결 이전 행(재고수량 없음)"과 "재고 0"을 구분해야 하는 칸에만 쓴다. 값이 있으면 그리드 서식(소수점 정책)을 그대로 쓴다.
 */
export function renderBlankWhenEmpty<T extends object>({ column, value }: F1GridCellRenderContext<T>) {
  return value === null || value === undefined || value === ''
    ? null
    : getCellDisplayValue(column, value as T[keyof T]);
}
