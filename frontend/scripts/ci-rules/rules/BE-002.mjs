export const id = 'BE-002';

// 컨트롤러가 요청·응답으로 직접 쓰는 VO(domain/model 의 *VO)는 Swagger @Schema 로 문서화한다.
// 컨트롤러가 참조하지 않는 내부·DB 전용 VO 는 대상이 아니다. (판정 기준: 팀 확정 2026-11-30)
export function check(file, options, ctx) {
  if (file.code === null || !file.path.includes('/domain/model/') || !file.path.endsWith('VO.java')) return [];
  const name = file.path.slice(file.path.lastIndexOf('/') + 1, -'.java'.length);
  if (!ctx?.controllerTypes?.has(name) || file.code.includes('@Schema')) return [];
  return [{ line: 1, message: `${name} 은(는) 컨트롤러가 사용하는 VO 인데 @Schema 가 없습니다. 클래스·필드에 Swagger @Schema 를 작성하세요` }];
}
