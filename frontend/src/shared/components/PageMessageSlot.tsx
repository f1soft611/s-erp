import { Children, type ReactNode } from 'react';

/**
 * 화면 상단 메시지는 한 번에 하나만 표시한다.
 *
 * 자식을 우선순위 순서(앞이 우선)로 넘기면 표시할 것이 있는 첫 번째 항목만 렌더링한다.
 * 우선순위: 화면을 쓸 수 없게 하는 조회 오류 → 처리 오류 → 입력 검증 → 안내.
 * 자식은 표시 여부를 조건으로 넘긴다(`{error ? <Alert … /> : null}`). 내부에서 null을 반환하는
 * 컴포넌트(빈 메시지의 PageMessageArea, 정상 상태의 SalesDecimalPolicyError)도 조건으로 감싸야 한다.
 */
export function PageMessageSlot({ children }: { children?: ReactNode }) {
  // Children.toArray는 null·undefined·boolean 자식을 버린다.
  const [first] = Children.toArray(children);
  return first ?? null;
}
