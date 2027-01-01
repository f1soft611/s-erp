import { describe, expect, it } from 'vitest';
import { filterMentionCandidates, highlightMentionsInHtml, resolveSubmittedMentions } from '../src/shared/components/feed/commentMentions';

const marked = (html: string, names: string[]) => {
  const container = document.createElement('div');
  container.innerHTML = highlightMentionsInHtml(html, names);
  return Array.from(container.querySelectorAll('span.comment-mention')).map((element) => element.textContent);
};

describe('highlightMentionsInHtml', () => {
  it('wraps user and @ALL mentions in a styled mention span', () => {
    expect(marked('<p>@홍길동, 확인 부탁 @ALL</p>', ['홍길동'])).toEqual(['@홍길동', '@ALL']);
  });

  it('does not treat e-mail addresses or link text as mentions', () => {
    expect(marked('<p>user@example.com <a href="https://example.com">@링크</a></p>', ['링크', 'example'])).toEqual([]);
  });

  it('keeps mention text as text so injected markup is not executed', () => {
    const container = document.createElement('div');
    container.innerHTML = highlightMentionsInHtml('<p>@&lt;img src=x onerror=alert(1)&gt;</p>', ['<img src=x onerror=alert(1)>']);

    expect(container.querySelector('img')).toBeNull();
  });

  it('marks only known names, including honorific suffixes and names with spaces', () => {
    expect(marked('<p>@홍길동님 @아무개 @테스트 사용자 01 @allow</p>', ['홍길동', '테스트 사용자 01']))
      .toEqual(['@홍길동', '@테스트 사용자 01']);
  });

  it('prefers the longest name', () => {
    expect(marked('<p>@김철수 확인</p>', ['김철', '김철수'])).toEqual(['@김철수']);
  });
});

describe('filterMentionCandidates', () => {
  const options = [
    { userId: 1, name: '홍길동', departmentName: '영업' },
    { userId: 2, name: '시스템관리자', departmentName: '전산' },
    { userId: 3, name: '관리자', departmentName: '경영지원' },
  ];

  it('narrows candidates by typed text and ranks prefix matches first', () => {
    expect(filterMentionCandidates(options, '관리').map((item) => item.kind === 'user' ? item.name : 'ALL'))
      .toEqual(['관리자', '시스템관리자']);
  });

  it('offers @ALL only for an empty query or an ALL keyword', () => {
    expect(filterMentionCandidates(options, '')[0]).toEqual({ kind: 'all' });
    expect(filterMentionCandidates(options, 'al')[0]).toEqual({ kind: 'all' });
    expect(filterMentionCandidates(options, '전')[0]).toEqual({ kind: 'all' });
    expect(filterMentionCandidates(options, '홍').some((item) => item.kind === 'all')).toBe(false);
  });

  it('matches department names too', () => {
    expect(filterMentionCandidates(options, '영업').map((item) => item.kind === 'user' && item.userId)).toEqual([1]);
  });

  it('leaves out highlight-only users', () => {
    expect(filterMentionCandidates([{ userId: 9, name: '본인', highlightOnly: true }], '본')).toEqual([]);
  });
});

describe('resolveSubmittedMentions', () => {
  const options = [
    { userId: 1, name: '홍길동' },
    { userId: 2, name: '홍길동' },
    { userId: 3, name: '이서연' },
    { userId: 4, name: '본인', highlightOnly: true },
  ];

  it('notifies a unique name even with an honorific or when typed by hand', () => {
    expect(resolveSubmittedMentions('@이서연님 확인', [], options))
      .toEqual({ mentionedUserIds: [3], mentionAll: false });
  });

  it('notifies only the picked user among same names', () => {
    expect(resolveSubmittedMentions('@홍길동 확인', [2], options).mentionedUserIds).toEqual([2]);
  });

  it('notifies nobody for an ambiguous hand-typed name, a removed pick or a highlight-only user', () => {
    expect(resolveSubmittedMentions('@홍길동 @본인', [3], options).mentionedUserIds).toEqual([]);
  });

  it('follows the @ALL text', () => {
    expect(resolveSubmittedMentions('모두 확인', [], options).mentionAll).toBe(false);
    expect(resolveSubmittedMentions('@ALL 확인', [], options).mentionAll).toBe(true);
  });
});
