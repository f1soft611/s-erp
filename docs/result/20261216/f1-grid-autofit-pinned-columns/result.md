# F1-Grid 컬럼 길이 자동 조정 보정 (트리·순번 컬럼)

## 증상
- 트리 컬럼(메뉴 관리 `메뉴명`, 고정 컬럼)에서 자동 조정 시 컬럼이 좁아져 텍스트가 `나…`처럼 잘림.
- 순번(`rownumber`) 고정 컬럼이 자동 조정 시 지나치게 넓어짐.

## 원인
- 트리 컬럼의 체크박스·펼침 슬롯·들여쓰기는 `cellAdornment`로 그려지지만, 자동 조정은 `renderCell`이 있는 컬럼만 DOM 측정하고 나머지는 텍스트 너비만 계산해 adornment 폭이 빠짐.
- 순번 컬럼은 행 번호를 표시하는데 측정은 `row[field]`(행 ID 문자열)를 사용함.

## 수정
- `F1Grid.tsx`: adornment가 있는 컬럼도 DOM 측정 대상에 포함, `cellAdornment` 전달.
- `GridAutoFitMeasure.tsx`: adornment + 텍스트를 함께 렌더링해 측정(좌우 여백 32px).
- `grid.utils.ts`: `rownumber`는 행 수 자릿수 기준으로 측정.
- `F1-GRID.md` 자동 조정 항목 갱신, `tests/f1-grid.test.tsx` 회귀 테스트 추가.

## 회귀 검증
- `npx vitest run tests/f1-grid.test.tsx`: 첫 수정 후 221건 통과, 순번 수정 후 자동 조정 관련 6건 통과.
- 브라우저 육안 확인(스크린샷)은 미수행.

## 커밋 제목/내용
fix(f1-grid): 자동 조정 시 트리·순번 컬럼 너비 보정
- 트리 adornment 폭 반영, 순번 컬럼은 행 번호 기준 측정
