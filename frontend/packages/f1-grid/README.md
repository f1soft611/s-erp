# F1-Grid

ERP와 독립적으로 빌드하는 React/TypeScript 그리드다. 현재는 저장소 내부의 비공개 npm workspace이며 공개 레지스트리에 배포하지 않는다.

## 빌드와 설치

`frontend`에서 의존성을 설치한 뒤 `npm run build --workspace @f1soft/f1-grid`를 실행한다. ERP의 `dev`, `build`, `typecheck`, `test`, `test:ci`, `test:watch` 명령도 먼저 패키지를 빌드한다. 패키지 소스 편집 중에는 패키지 빌드를 다시 실행해야 한다.

다른 프로젝트에서 로컬 검증할 때는 빌드 후 패키지 폴더를 `npm pack`으로 압축하고 생성된 `.tgz`를 `npm install`로 설치한다. React, React DOM, MUI, Emotion 및 MUI X Date Pickers는 소비 프로젝트가 호환 버전을 설치해야 한다. dayjs와 exceljs는 패키지 의존성이다.

```tsx
import { F1Grid, type F1GridColumn } from '@f1soft/f1-grid';

type Row = { id: number; name: string };
const columns: F1GridColumn<Row>[] = [{ field: 'name', headerName: 'Name' }];

<F1Grid rows={[{ id: 1, name: 'Example' }]} columns={columns} rowKey="id" />;
```

`F1GridDecimalProvider`는 서버 조회 없이 단일 또는 숫자 유형별 소수점 규칙을 전달한다. `F1GridDisplayScaleProvider`는 행 크기 배율을 전달하며, 생략 시 기존 ERP 기본값인 `0.9`를 사용한다. ERP의 정책 조회·캐시·오류 처리는 패키지가 아닌 ERP 어댑터에 남아 있다.

루트 `index.ts`가 주 공개 API다. ERP에서 사용하는 하위 모듈 경로도 제공하지만 내부 구현 경로는 장기 안정 API가 아니다. ERP 전용 소수점 정책 연결은 `frontend/src/shared/grid-decimal-policy`에 있다. 패키지는 ESM과 TypeScript 선언을 제공한다. Worker와 Excel 기능은 빌드 산출물에 포함되며, React와 테마는 소비 앱과 공유한다.
