import { beforeEach, describe, expect, it } from 'vitest';
import { buildNavSections, matchesName, navKey, type NavItem } from '../src/pages/groupware/community/works/data/roomNav';
import { loadNavPrefs, pushRecent, saveNavPrefs } from '../src/pages/groupware/community/works/data/roomNavPrefs';

const room = (id: string, name: string): NavItem => ({ type: 'ROOM', id, name });
const app = (id: string, name: string): NavItem => ({ type: 'APP', id, name });
const names = (sections: ReturnType<typeof buildNavSections>) =>
  sections.map((section) => [section.title, section.items.map((item) => item.name)]);

describe('matchesName', () => {
  it('대소문자와 공백을 무시한다', () => {
    expect(matchesName('신제품 ERP 개발', 'erp개발')).toBe(true);
  });

  it('초성으로 찾는다', () => {
    expect(matchesName('생산팀 설비관리', 'ㅅㅅㅌ')).toBe(true);
    expect(matchesName('생산팀 설비관리', 'ㅅㅂ')).toBe(true);
    expect(matchesName('품질 클레임', 'ㅅㅅ')).toBe(false);
  });

  it('한글 입력기가 겹자음으로 합친 초성도 찾는다', () => {
    expect(matchesName('검사', 'ㄳ')).toBe(true);
    expect(matchesName('부서 회의', 'ㅄ')).toBe(true);
  });
});

describe('buildNavSections', () => {
  const items = [room('1', '회의'), room('2', '가공팀'), app('1', '점검대장'), app('2', '비품')];

  it('관심은 이름순으로 위에, 나머지는 전체에 원래 순서로 둔다', () => {
    const sections = buildNavSections(items, new Set(['APP:1', 'ROOM:2']), [], '');
    expect(names(sections)).toEqual([['★ 관심', ['가공팀', '점검대장']], ['전체', ['회의', '비품']]]);
  });

  it('관심이 아닌 항목이 8개 미만이면 최근을 보이지 않는다', () => {
    expect(buildNavSections(items, new Set(), ['ROOM:1'], '').map((section) => section.id)).toEqual(['all']);
  });

  it('8개 이상이면 관심을 뺀 최근 3개를 연 순서로 보인다', () => {
    const many = Array.from({ length: 10 }, (_, index) => room(String(index + 1), `방${index + 1}`));
    const sections = buildNavSections(many, new Set(['ROOM:1']), ['ROOM:5', 'ROOM:1', 'ROOM:99', 'ROOM:3', 'ROOM:7', 'ROOM:2'], '');
    expect(names(sections)[1]).toEqual(['최근', ['방5', '방3', '방7']]);
    expect(sections[2].items).toHaveLength(9);
  });

  it('검색하면 구역 없이 결과만 보인다', () => {
    const sections = buildNavSections(items, new Set(['ROOM:2']), [], 'ㅈㄱ');
    expect(names(sections)).toEqual([['검색 결과 1건', ['점검대장']]]);
    expect(buildNavSections(items, new Set(), [], '없는이름')).toEqual([]);
  });

  it('협업방과 업무 표는 번호가 같아도 구분한다', () => {
    expect(navKey(room('1', 'a'))).not.toBe(navKey(app('1', 'a')));
  });
});

describe('nav prefs', () => {
  beforeEach(() => localStorage.clear());

  it('최근은 맨 앞에 넣고 중복을 지우며 10개까지만 둔다', () => {
    const recent = Array.from({ length: 10 }, (_, index) => `ROOM:${index}`);
    expect(pushRecent(recent, 'ROOM:5')[0]).toBe('ROOM:5');
    expect(pushRecent(recent, 'ROOM:5')).toHaveLength(10);
    expect(pushRecent(recent, 'APP:1')).toHaveLength(10);
  });

  it('테넌트와 사용자별로 따로 저장한다', () => {
    saveNavPrefs('t1', 'u1', { recent: ['ROOM:1'], collapsed: ['all'] });
    expect(loadNavPrefs('t1', 'u1')).toEqual({ recent: ['ROOM:1'], collapsed: ['all'] });
    expect(loadNavPrefs('t2', 'u1')).toEqual({ recent: [], collapsed: [] });
  });

  it('저장값이 깨져 있으면 빈 값으로 시작한다', () => {
    localStorage.setItem('works-nav:t1:u1', '{"recent":3');
    expect(loadNavPrefs('t1', 'u1')).toEqual({ recent: [], collapsed: [] });
  });
});
