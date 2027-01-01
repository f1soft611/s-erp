export type NavType = 'ROOM' | 'APP';
export type NavItem = { type: NavType; id: string; name: string;
  /** 방 색상. 업무 표에는 없다. */
  color?: string };
export type NavSectionId = 'favorite' | 'recent' | 'all' | 'search';
export type NavSection = { id: NavSectionId; title: string; items: NavItem[] };

/** 관심이 아닌 항목이 이보다 적으면 '최근'은 '전체'와 겹치기만 해서 숨긴다. */
const RECENT_MIN_ITEMS = 8;
const RECENT_SHOWN = 3;

const CHOSUNG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
// 두벌식 입력기는 모음 없이 이어 친 두 자음을 겹자음 한 글자로 합친다.
const COMPOUND: Record<string, string> = {
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};
const HANGUL_FIRST = 0xac00;
const HANGUL_COUNT = 11172;

export const navKey = (item: Pick<NavItem, 'type' | 'id'>) => `${item.type}:${item.id}`;

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, '');
const initials = (text: string) =>
  Array.from(text, (letter) => {
    const code = letter.charCodeAt(0) - HANGUL_FIRST;
    return code >= 0 && code < HANGUL_COUNT ? CHOSUNG[Math.floor(code / 588)] : letter;
  }).join('');

export function matchesName(name: string, keyword: string): boolean {
  const target = normalize(name);
  const query = Array.from(normalize(keyword), (letter) => COMPOUND[letter] ?? letter).join('');
  return target.includes(query) || initials(target).includes(query);
}

export function buildNavSections(items: NavItem[], favorites: Set<string>, recent: string[], keyword: string): NavSection[] {
  if (normalize(keyword)) {
    const found = items.filter((item) => matchesName(item.name, keyword));
    return found.length ? [{ id: 'search', title: `검색 결과 ${found.length}건`, items: found }] : [];
  }

  const starred = items
    .filter((item) => favorites.has(navKey(item)))
    .sort((left, right) => left.name.localeCompare(right.name, 'ko'));
  const rest = items.filter((item) => !favorites.has(navKey(item)));
  const byKey = new Map(rest.map((item) => [navKey(item), item]));
  const latest =
    rest.length < RECENT_MIN_ITEMS
      ? []
      : recent.flatMap((key) => byKey.get(key) ?? []).slice(0, RECENT_SHOWN);

  const sections: NavSection[] = [
    { id: 'favorite', title: '★ 관심', items: starred },
    { id: 'recent', title: '최근', items: latest },
    { id: 'all', title: '전체', items: rest },
  ];
  return sections.filter((section) => section.items.length > 0);
}
