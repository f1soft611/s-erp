import { Extension, Mark } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

export const COMMENT_MENTION_CLASS = 'comment-mention';

export type MentionOption = {
  userId: number;
  name: string;
  departmentName?: string;
  profileImage?: string | null;
  /** 본인·접근 불가 사용자처럼 태그 표시에만 쓰고 후보·알림에서는 뺀다. */
  highlightOnly?: boolean;
};

export type MentionCandidate =
  | { kind: 'all' }
  | ({ kind: 'user' } & MentionOption);

const ALL_KEYWORDS = ['all', '전체'];

export function filterMentionCandidates(
  options: MentionOption[],
  query: string,
): MentionCandidate[] {
  const keyword = query.trim().toLowerCase();
  const users = options
    .filter((option) => !option.highlightOnly)
    .filter((option) => !keyword
      || option.name.toLowerCase().includes(keyword)
      || (option.departmentName ?? '').toLowerCase().includes(keyword))
    .sort((left, right) => {
      if (!keyword) return 0;
      return Number(!left.name.toLowerCase().startsWith(keyword))
        - Number(!right.name.toLowerCase().startsWith(keyword));
    })
    .map((option): MentionCandidate => ({ kind: 'user', ...option }));
  const includeAll = !keyword || ALL_KEYWORDS.some((word) => word.startsWith(keyword));
  return includeAll ? [{ kind: 'all' }, ...users] : users;
}

// 이름 뒤에는 한글 조사·존칭("님")이 붙을 수 있고, 영문·숫자가 이어지면 다른 단어다.
function findMentions(text: string, names: string[]): Array<{ start: number; end: number; name: string }> {
  const ordered = Array.from(new Set(['ALL', ...names.filter(Boolean)])).sort((left, right) => right.length - left.length);
  const found: Array<{ start: number; end: number; name: string }> = [];
  for (let start = text.indexOf('@'); start >= 0; start = text.indexOf('@', start + 1)) {
    if (start > 0 && !/\s/.test(text[start - 1])) continue;
    const name = ordered.find((candidate) => {
      const typed = text.slice(start + 1, start + 1 + candidate.length);
      const matches = candidate === 'ALL' ? typed.toUpperCase() === 'ALL' : typed === candidate;
      return matches && !/[A-Za-z0-9_]/.test(text[start + 1 + candidate.length] ?? '');
    });
    if (name) found.push({ start, end: start + 1 + name.length, name });
  }
  return found;
}

/**
 * 파랗게 보이는 태그와 알림 대상을 같은 규칙으로 정한다.
 * 같은 이름이 여럿이면 목록에서 고른 사람만 보내고, 고르지 않았으면 보내지 않는다.
 */
export function resolveSubmittedMentions(
  text: string,
  pickedUserIds: number[],
  options: MentionOption[],
): { mentionedUserIds: number[]; mentionAll: boolean } {
  const names = new Set(findMentions(text, options.map((option) => option.name)).map((mention) => mention.name));
  const mentionedUserIds: number[] = [];
  names.forEach((name) => {
    const sameName = options.filter((option) => option.name === name && !option.highlightOnly);
    const picked = sameName.filter((option) => pickedUserIds.includes(option.userId));
    const targets = picked.length > 0 ? picked : sameName.length === 1 ? sameName : [];
    targets.forEach((option) => mentionedUserIds.push(option.userId));
  });
  return { mentionedUserIds, mentionAll: names.has('ALL') };
}

const SKIPPED_TAGS = new Set(['A', 'CODE', 'PRE']);

function isInsideSkippedTag(node: Node): boolean {
  let parent = node.parentElement;
  while (parent) {
    if (SKIPPED_TAGS.has(parent.tagName)) return true;
    parent = parent.parentElement;
  }
  return false;
}

export function highlightMentionsInHtml(html: string, names: string[]): string {
  if (typeof DOMParser === 'undefined' || !html.includes('@')) return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text);

  textNodes.forEach((textNode) => {
    if (isInsideSkippedTag(textNode)) return;
    const text = textNode.data;
    const ranges = findMentions(text, names);
    if (ranges.length === 0) return;
    const fragment = doc.createDocumentFragment();
    let cursor = 0;
    ranges.forEach(({ start, end }) => {
      if (start > cursor) fragment.appendChild(doc.createTextNode(text.slice(cursor, start)));
      const span = doc.createElement('span');
      span.className = COMMENT_MENTION_CLASS;
      span.textContent = text.slice(start, end);
      fragment.appendChild(span);
      cursor = end;
    });
    if (cursor < text.length) fragment.appendChild(doc.createTextNode(text.slice(cursor)));
    textNode.replaceWith(fragment);
  });
  return doc.body.innerHTML;
}

const isSkippedText = (node: ProseMirrorNode) =>
  node.marks.some((mark) => mark.type.name === 'link' || mark.type.name === 'code');

function buildMentionDecorations(doc: ProseMirrorNode, names: string[]): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, position) => {
    if (!node.isText || !node.text) return;
    if (isSkippedText(node)) return;
    findMentions(node.text, names).forEach(({ start, end }) => {
      decorations.push(Decoration.inline(position + start, position + end, {
        class: COMMENT_MENTION_CLASS,
      }));
    });
  });
  return DecorationSet.create(doc, decorations);
}

/** 목록에서 고른 사람을 기억하는 표시. 저장하는 HTML에는 남기지 않는다(unwrapMentionRefs). */
export const MentionRef = Mark.create({
  name: 'mentionRef',
  inclusive: false,
  addAttributes() {
    return { userId: { default: null, rendered: false } };
  },
  renderHTML() {
    return ['span', { 'data-mention-ref': '' }, 0];
  },
});

export function unwrapMentionRefs(html: string): string {
  return html.replace(/<span data-mention-ref="">([^<]*)<\/span>/g, '$1');
}

/** 알림 판별에 쓸 본문 글과, 글자가 그대로 남아 있는 고른 사용자 ID. */
export function readEditorMentions(doc: ProseMirrorNode, options: MentionOption[]): { text: string; pickedUserIds: number[] } {
  let text = '';
  const pickedUserIds: number[] = [];
  doc.descendants((node) => {
    if (node.isBlock || node.type.name === 'hardBreak') text += '\n';
    if (!node.isText || !node.text) return;
    text += isSkippedText(node) ? '\n' : node.text;
    const userId = node.marks.find((mark) => mark.type.name === 'mentionRef')?.attrs.userId as number | undefined;
    const option = options.find((item) => item.userId === userId);
    if (option && node.text === `@${option.name}`) pickedUserIds.push(option.userId);
  });
  return { text, pickedUserIds };
}

export const MentionHighlight = Extension.create<{ getNames: () => string[] }>({
  name: 'mentionHighlight',
  addOptions() {
    return { getNames: () => [] };
  },
  addProseMirrorPlugins() {
    const { getNames } = this.options;
    return [
      new Plugin({
        key: new PluginKey('mentionHighlight'),
        props: {
          decorations: (state) => buildMentionDecorations(state.doc, getNames()),
        },
      }),
    ];
  },
});

export const commentMentionSx = {
  [`& .${COMMENT_MENTION_CLASS}`]: {
    color: 'primary.main',
    bgcolor: 'rgba(25, 118, 210, 0.12)',
    borderRadius: '4px',
    fontWeight: 700,
    px: '3px',
    py: '1px',
  },
} as const;
