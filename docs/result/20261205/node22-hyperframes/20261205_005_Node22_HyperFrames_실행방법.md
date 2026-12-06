# 영상 제작용 Node.js 22와 HyperFrames 실행 방법

## 설치 상태

- 이 PC의 영상 제작용 Node.js: `D:\f1soft\dev\react\S-ERP\tools\erp-manual-video\node-runtime\node-v22.23.5-win-x64`
- 별도 ZIP 배포본을 설치했으며, 시스템 PATH와 기존 전역 Node.js는 변경하지 않았다.
- Node.js 공식 배포본의 SHA-256을 확인했다.
- HyperFrames `0.9.107`의 코어 스킬 6개를 사용자 스킬 경로에 설치했다. 새 Copilot 세션에서 스킬을 다시 로드해야 한다.
- 설치 도구의 자동 위험 평가에서 `reverse-any-video`가 High Risk로 표시됐다. 이는 스캐너 결과이며, 사용 전 해당 스킬과 평가 내용을 검토한다.
- `tools/erp-manual-video/`는 Git에서 제외된다. Node 실행 파일과 이 폴더의 프로젝트는 다른 PC나 새 클론에 자동으로 포함되지 않는다.

## PowerShell에서 실행

새 PowerShell 창에서 다음을 실행한다. 아래 PATH 변경은 **현재 창에만** 적용된다.

```powershell
Set-Location 'D:\f1soft\dev\react\S-ERP'
$nodeDir = (Resolve-Path '.\tools\erp-manual-video\node-runtime\node-v22.23.5-win-x64').Path
$env:PATH = "$nodeDir;$env:PATH"
node --version
npm --version
```

`node --version`이 `v22.23.5`를 출력하면 영상 프로젝트를 실행할 수 있다.

```powershell
Set-Location '.\tools\erp-manual-video\document-link-sharing'
npm run check
```

구성이 완성된 후 렌더링할 때는 같은 창에서 다음을 사용한다.

```powershell
npm run render -- --output renders/document-link-sharing.mp4
```

현재 프로젝트는 빈 템플릿이므로 `check` 성공만으로 영상 완성을 의미하지 않는다. PowerShell 창을 닫으면 PATH 변경이 사라지며, 새 창에서는 위 설정을 다시 실행한다.

## 다른 환경에서 사용할 때

위 경로와 버전은 이 PC의 설치 상태다. 다른 PC에서는 공식 Node.js 22 배포본을 별도 경로에 설치하고 SHA-256을 확인한 뒤, `$nodeDir`을 해당 경로로 바꾼다. 시스템 전역 Node.js를 교체할 필요는 없다. 프로젝트 및 에셋도 별도로 준비해야 한다.

HyperFrames 스킬은 공식 CLI의 `skills update`로 설치했으며, composition 작성 전에 새 Copilot 세션에서 관련 스킬을 로드한다. 프로젝트의 `AGENTS.md`와 CLI 버전 고정 설정을 따른다.

## 작업 기록

- 확인: 별도 Node.js `v22.23.5` 및 npm `10.9.9` 실행, HyperFrames 코어 스킬 6개 파일 존재.
- 기존 전역 Node.js: `v22.17.1` 유지.
- 영상 프로젝트 `npm run check`: 통과. 빈 템플릿에 정적 화면 경고와 무음 안내가 있다.
- 커밋 제목 예시: `docs: 영상 제작용 Node 실행 방법 기록`
- 커밋 내용 예시: `별도 Node 22 환경과 HyperFrames 스킬 사용 방법을 안내한다.`
