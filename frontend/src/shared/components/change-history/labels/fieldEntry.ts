/**
 * 이력 항목 등록. 문자열은 라벨만, `hidden`은 숨김 항목, `values`는 저장 값(코드)을 화면 문구로 바꾸는 선택 맵이다.
 */
export type FieldEntry =
  | string
  | { label: string; hidden: true }
  | { label: string; hidden?: false; values: Record<string, string> };

export const HIDDEN = (label: string): FieldEntry => ({ label, hidden: true });

/** 값(코드) → 화면 문구 매핑이 있는 항목. 매핑에 없는 값은 원문 그대로 보인다. */
export const WITH_VALUES = (label: string, values: Record<string, string>): FieldEntry => ({ label, values });
