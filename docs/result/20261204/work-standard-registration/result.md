# 작업표준서 등록(레시피) 영상 제작 결과

## 결과물

- 메뉴얼 영상: `01_작업표준서_등록_사용법.mp4`
- 검수용 contact sheet: `review-contact-sheet.png`
- 실제 화면 기준 사용 순서: `steps.md`
- 재사용 시나리오: `tools/erp-manual-video/scenarios/work-standard-registration.json`
- 공통 제작·검수 절차: `tools/erp-manual-video/README.md`

## 제작 및 검수

- 대상 메뉴 경로와 화면 필드, 품목 선택, 공정 선택, 저장 결과를 로컬 ERP 화면에서 확인했습니다.
- 사용자 승인 경계에 따라 격리 테스트 환경에서 합성 테스트 데이터 한 건을 저장했고, 성공 알림과 등록된 화면을 확인했습니다. 운영 데이터는 수정하지 않았습니다.
- 영상은 OpenScreen 2 v2.4.0에서 편집·내보냈습니다. 화면비는 16:9, 해상도는 1920×1080, 프레임률은 30fps이며 재생 시간은 122.3초입니다. 비디오는 H.264, 오디오 스트림은 무음 AAC입니다.
- FFmpeg/ffprobe/ffplay는 `2025-08-11-git-3542260376-essentials_build` 빌드를 사용했습니다. `ffprobe` 메타데이터 확인, 전체 파일 디코드, `ffplay` 전체 재생이 오류 없이 끝났습니다.
- OpenScreen contact sheet로 주요 장면을 확인했고, FFmpeg로 저장된 contact sheet를 만든 뒤 화면 흐름과 자막을 다시 검토했습니다.
- 시나리오 검사기 테스트 10개 통과, 실제 시나리오 검사 결과 `Scenario valid`입니다.
- OpenScreen 오디오 분석에서 통합 음량과 피크가 모두 null로 확인되어 들리는 녹음 음성은 없습니다.

## 개인정보 및 범위

- 원본 녹화에는 회사정보 화면이 포함되어 있어 해당 화면 구간을 최종 타임라인에서 제외했습니다. 최종 MP4와 contact sheet에서 그 화면 및 회사 정보는 확인되지 않습니다.
- 녹화 원본은 OpenScreen 로컬 프로젝트에 남아 있으며, 원본을 공유하거나 배포하지 마세요. 원본 take는 최종 산출물에 포함하지 않았습니다.
- 영상은 등록 화면에서 시작하고 메뉴 경로를 오프닝 자막으로 안내합니다. 개인정보가 보이는 메뉴 이동 구간을 제거했으므로 실제 메뉴 클릭 과정은 영상에 포함되어 있지 않습니다.
- 시범 범위는 작업표준서 등록 메뉴 1개입니다. 전체 메뉴 통합본, 음성 설명, 배합비 및 부재료/셋트제품 입력 규칙은 제작·검증하지 않았습니다.
- OpenScreen MCP 도구에는 새 사용자 스타일 프리셋을 저장하는 기능이 노출되지 않아, 재사용 스타일 값은 README에 기록했습니다.
- OpenScreen 설정 화면이 Orca 앱 목록에 노출되지 않아 내보낸 후 MCP 편집 권한을 끄는 작업은 확인하지 못했습니다. MCP 편집 권한은 현재 설정 상태일 수 있으므로 앱 설정에서 직접 비활성화해야 합니다.

## 재실행 및 변경 제목

```powershell
Push-Location tools\erp-manual-video
npm test
npm run validate -- scenarios\work-standard-registration.json
Pop-Location
```

권장 커밋 제목: `docs: add work-standard tutorial video workflow`

요청하지 않은 커밋은 생성하지 않았습니다.
