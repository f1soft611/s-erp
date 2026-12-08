export const id = 'UI-010';

// 저장·조회 후 편집 그리드를 다시 만드는 키(loadKey)는 매번 달라야 한다. (2026-12-08 작업표준서 공정절차 dirty 잔존 버그)
// F1Grid 는 rows prop 이 바뀌어도 내부에 변경 행이 있으면 데이터를 갈아끼우지 않는다. 같은 키로 저장 응답을 다시 적용하면
// 재마운트가 일어나지 않아 저장 전 변경이 그리드에 남고, 다음 상호작용에서 dirty 가 다시 올라온다.
// 대상: `setLoadKey` 를 쓰는 src/pages 파일. 그 파일의 `item-…`/`new-…` 키 템플릿 리터럴은
// Date.now() 또는 *Seq / counter 증가값(.current)을 포함해야 한다.
const KEY_TEMPLATE = /`((?:item|new)-[^`]*)`/g;
const UNIQUE_PART = /Date\.now\(\)|[sS]eq[A-Za-z]*\.current|[cC]ounter[A-Za-z]*\.current/;

export function check(file) {
  if (!file.ast || !file.path.startsWith('src/pages/') || !/\bsetLoadKey\s*\(/.test(file.text)) return [];
  const hits = [];
  const lines = file.text.split('\n');
  lines.forEach((line, index) => {
    KEY_TEMPLATE.lastIndex = 0;
    let match;
    while ((match = KEY_TEMPLATE.exec(line)) !== null) {
      if (!UNIQUE_PART.test(match[1])) {
        hits.push({ line: index + 1, message: `그리드 재마운트 키 \`${match[1]}\` 가 매번 달라지지 않습니다. 같은 항목을 다시 저장·조회하면 그리드가 남아 dirty 가 잔존합니다` });
      }
    }
  });
  return hits;
}
