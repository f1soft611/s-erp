# Change History Long Values Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development.

**Goal:** 긴 변경 이력 텍스트는 2줄 말줄임과 전체값 툴팁으로, Base64 이미지는 미리보기로 표시한다.

**Architecture:** 공통 `ChangeDiffView`의 변경 전/후 셀 렌더링만 한 개의 로컬 값 컴포넌트로 분리한다. 기존 스냅샷 비교와 문서 필드 라벨 매핑은 수정하지 않는다.

**Tech Stack:** React, TypeScript, MUI `Tooltip`/`Box`, Vitest, Testing Library

---

### Task 1: 긴 텍스트와 이미지 미리보기 회귀 테스트 추가

**Files:**
- Modify: `frontend/tests/change-history-panel.test.tsx`

- [x] **Step 1: ChangeDiffView 이미지 및 긴 텍스트 테스트를 추가한다.**

```tsx
it('긴 텍스트는 2줄 말줄임과 전체값 툴팁을 적용한다', async () => {
  const text = '매우 긴 변경 내용 '.repeat(20);
  render(<ChangeDiffView before={{ remark: text }} after={{ remark: '변경됨' }} />);
  const before = screen.getByText(text);
  expect(before).toHaveStyle({
    display: '-webkit-box',
    WebkitLineClamp: '2',
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  });
  fireEvent.mouseOver(before);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
});

it('Base64 이미지 값은 원문 대신 이미지 미리보기로 표시한다', () => {
  const image = 'data:image/png;base64,aGVsbG8=';
  render(<ChangeDiffView before={{ processImage: image }} after={{ processImage: null }} />);
  const preview = screen.getByRole('img', { name: '변경 전 이미지 미리보기' });
  expect(preview).toHaveAttribute('src', image);
  expect(preview).toHaveStyle({ maxWidth: '160px', maxHeight: '120px' });
  expect(screen.queryByText(image)).not.toBeInTheDocument();
});
```

- [x] **Step 2: 대상 테스트를 실행하고 새 테스트가 실패하는지 확인한다.**

Run:

```powershell
cd frontend
npm run test -- tests/change-history-panel.test.tsx
```

Expected: 긴 텍스트와 이미지 미리보기 테스트가 현재 구현에 없어서 실패한다.

### Task 2: 공통 셀 렌더링 구현

**Files:**
- Modify: `frontend/src/shared/components/change-history/ChangeDiffView.tsx`

- [x] **Step 1: MUI Tooltip import를 추가한다.**

```tsx
import { Tooltip } from '@mui/material';
```

기존 import 목록은 `@mui/material` 단일 import에 `Tooltip`을 추가한다.

- [x] **Step 2: Data URL 이미지 판별과 값 셀 컴포넌트를 구현한다.**

```tsx
const isBase64Image = (value: string) =>
  /^data:image\/(?:png|jpeg|jpg|gif|webp|bmp);base64,/i.test(value);

function DiffValue({ value, label }: { value: unknown; label: string }) {
  const text = formatDiffValue(value);
  if (typeof value === 'string' && isBase64Image(value)) {
    return (
      <Box component="img"
        src={value}
        alt={label}
        sx={{ display: 'block', maxWidth: 160, maxHeight: 120, width: 'auto', height: 'auto', objectFit: 'contain' }}
      />
    );
  }
  return (
    <Tooltip title={text} disableInteractive={text.length === 0}>
      <Box
        component="span"
        sx={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
        }}
      >
        {text}
      </Box>
    </Tooltip>
  );
}
```

- [x] **Step 3: 변경 전/후 TableCell에 DiffValue를 적용한다.**

```tsx
<TableCell sx={{ overflowWrap: 'anywhere' }}>
  <DiffValue value={row.before} label="변경 전 이미지 미리보기" />
</TableCell>
<TableCell sx={{ overflowWrap: 'anywhere' }}>
  <DiffValue value={row.after} label="변경 후 이미지 미리보기" />
</TableCell>
```

- [x] **Step 4: 대상 테스트를 다시 실행해 통과하는지 확인한다.**

Run:

```powershell
cd frontend
npm run test -- tests/change-history-panel.test.tsx
```

Expected: 기존 변경 이력 테스트와 신규 텍스트/이미지 테스트가 모두 통과한다.

### Task 3: 문서와 결과 검증

**Files:**
- Modify: `docs/spec/20261207/20261207_004_변경이력긴값표시_상세사양서.md`
- Create: `docs/result/20261207/change-history-long-values/result.md`
- Add screenshots only if the browser is available and the UI can be reproduced.

- [x] **Step 1: 상세 사양서의 실제 구현 동작과 일치 여부를 확인한다.**

- Data URL 이미지 형식은 PNG/JPEG/GIF/WEBP/BMP를 지원한다.
- 일반 텍스트는 최대 2줄로 제한되고 전체값 툴팁을 사용한다.
- 표는 최소 너비와 내부 가로 스크롤을 유지한다.

- [x] **Step 2: 프론트 빌드와 관련 테스트를 실행한다.**

Run:

```powershell
cd frontend
npm run test -- tests/change-history-panel.test.tsx tests/change-diff.test.ts tests/change-field-labels.test.ts
npm run build
```

- [x] **Step 3: 결과 문서를 작성한다.**

```markdown
# 변경 이력 긴 값 표시 결과

- 작업지시서: [링크]
- 계획서: [링크]
- 사양서: [링크]
- 변경 범위: 공통 ChangeDiffView
- 검증: 관련 Vitest 테스트와 프론트 빌드
```
