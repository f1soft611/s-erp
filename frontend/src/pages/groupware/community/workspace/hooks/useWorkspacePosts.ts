import { useCallback, useEffect, useRef, useState } from 'react';
import {
  WORKSPACE_POST_PAGE_SIZE,
  addComment as addCommentRequest,
  createPost as createPostRequest,
  deletePost as deletePostRequest,
  deleteComment as deleteCommentRequest,
  listPosts,
  movePost as movePostRequest,
  updateComment as updateCommentRequest,
  updatePost as updatePostRequest,
  updateValues as updateValuesRequest,
} from '../services/workspace.service';
import type { WorkspacePost } from '../types/workspace.types';

export type NewPostInput = {
  /** 첨부만 실패해 이미 저장된 새 글의 ID. */
  savedPostId?: string;
  title: string;
  body: string;
  columnId: string | null;
  /** 항목 값. 수정에서는 바꾼 것만 담는다. */
  values?: Record<string, unknown>;
  updatedAt?: string;
  /** 새로 올릴 첨부 파일. */
  files: File[];
  /** 수정 창에서 지운 기존 첨부의 파일 ID. */
  removedAttachmentIds: string[];
};

/** flat: 방 전체를 한 목록으로(피드·리스트·첨부·컬럼 없는 칸반), columns: 칸반 컬럼별 목록. */
export type WorkspacePostsMode = 'flat' | 'columns';

export type WorkspacePostsSection = {
  totalCount: number;
  hasMore: boolean;
  loadingMore: boolean;
  error: string | null;
};

type Section = {
  items: WorkspacePost[];
  nextCursor: string | null;
  totalCount: number;
  loadingMore: boolean;
  error: string | null;
};

const FLAT = '';
const MAX_REFRESH_SIZE = 50;
const EMPTY_SECTION: WorkspacePostsSection = { totalCount: 0, hasMore: false, loadingMore: false, error: null };

const summarize = (section: Section | undefined): WorkspacePostsSection =>
  section
    ? { totalCount: section.totalCount, hasMore: section.nextCursor !== null, loadingMore: section.loadingMore, error: section.error }
    : EMPTY_SECTION;

/**
 * 협업방 글을 20건씩 불러온다. 글·댓글을 바꾼 뒤에는 이미 불러온 건수(최대 50)만큼 처음부터 다시 조회해
 * 순서·건수·이동한 카드가 서버와 항상 일치하게 한다.
 */
export function useWorkspacePosts(
  roomId: string | null,
  mode: WorkspacePostsMode = 'flat',
  columnIds: string[] = [],
  /** 지정하면 columns 의 ID(`<항목 키>:<값>`)를 이 항목의 값별 목록으로 불러온다. */
  groupFieldId: number | null = null,
) {
  const [sections, setSections] = useState<Record<string, Section>>({});
  const [loading, setLoading] = useState(roomId !== null);
  const [error, setError] = useState<string | null>(null);
  const generationRef = useRef(0);
  const sectionsRef = useRef(sections);
  useEffect(() => {
    sectionsRef.current = sections;
  }, [sections]);

  const columnKey = columnIds.join(',');
  const keys = mode === 'flat' ? [FLAT] : columnKey ? columnKey.split(',') : [];
  const keysSignature = `${mode}:${groupFieldId ?? ''}:${columnKey}`;
  // 글·댓글을 바꿀 때마다 올라간다. 묶음 칸과 표를 함께 새로 읽는 데 쓴다.
  const [revision, setRevision] = useState(0);

  const filterOf = useCallback(
    (key: string) =>
      groupFieldId !== null && key !== FLAT
        ? { columnId: null, group: { fieldId: groupFieldId, value: key.slice(key.indexOf(':') + 1) } }
        : { columnId: key === FLAT ? null : key },
    [groupFieldId],
  );

  const load = useCallback(async () => {
    const generation = (generationRef.current += 1);
    if (roomId === null) {
      setSections({});
      setLoading(false);
      return;
    }
    const current = sectionsRef.current;
    const targets = mode === 'flat' ? [FLAT] : columnKey ? columnKey.split(',') : [];
    try {
      const entries = await Promise.all(
        targets.map(async (key) => {
          const loaded = current[key]?.items.length ?? 0;
          const size = Math.min(MAX_REFRESH_SIZE, Math.max(WORKSPACE_POST_PAGE_SIZE, loaded));
          const result = await listPosts(roomId, { size, cursor: null, ...filterOf(key) });
          const section: Section = {
            items: result.items,
            nextCursor: result.nextCursor,
            totalCount: result.totalCount,
            loadingMore: false,
            error: null,
          };
          return [key, section] as const;
        }),
      );
      if (generation !== generationRef.current) return;
      const next: Record<string, Section> = {};
      entries.forEach(([key, section]) => {
        next[key] = section;
      });
      setSections(next);
      setError(null);
    } catch (reason) {
      if (generation !== generationRef.current) return;
      setError(reason instanceof Error ? reason.message : '글 목록을 불러오지 못했습니다.');
    } finally {
      if (generation === generationRef.current) setLoading(false);
    }
  }, [roomId, mode, columnKey, filterOf]);

  // 변경 요청이 끝나는 시점에는 사용자가 이미 다른 방으로 옮겼을 수 있으므로, 항상 최신 방 기준으로 다시 불러온다.
  const reloadRef = useRef(load);
  useEffect(() => {
    reloadRef.current = load;
  }, [load]);

  // 방·보기 방식·컬럼 구성이 바뀌면 처음부터 다시 불러온다(이전 보기의 목록은 쓰지 않는다).
  const shownRef = useRef('');
  useEffect(() => {
    const scope = `${roomId}:${mode}:${groupFieldId ?? ''}`;
    // 같은 묶음 안에서 칸 구성만 바뀐 경우에는 보던 카드를 지우지 않고 새로 읽는다.
    if (shownRef.current !== scope || groupFieldId === null) {
      sectionsRef.current = {};
      setSections({});
      setLoading(roomId !== null);
    }
    shownRef.current = scope;
    void load();
  }, [load, roomId, keysSignature]);

  const loadMore = useCallback(
    async (columnId?: string) => {
      if (roomId === null) return;
      const key = columnId ?? FLAT;
      const section = sectionsRef.current[key];
      if (!section || section.nextCursor === null || section.loadingMore) return;
      const generation = generationRef.current;
      const cursor = section.nextCursor;
      setSections((current) => (current[key] ? { ...current, [key]: { ...current[key], loadingMore: true, error: null } } : current));
      try {
        const result = await listPosts(roomId, { size: WORKSPACE_POST_PAGE_SIZE, cursor, ...filterOf(key) });
        if (generation !== generationRef.current) return;
        setSections((current) => {
          const base = current[key];
          if (!base) return current;
          const known = new Set(base.items.map((item) => item.id));
          return {
            ...current,
            [key]: {
              ...base,
              items: [...base.items, ...result.items.filter((item) => !known.has(item.id))],
              nextCursor: result.nextCursor,
              totalCount: result.totalCount,
              loadingMore: false,
              error: null,
            },
          };
        });
      } catch (reason) {
        if (generation !== generationRef.current) return;
        const message = reason instanceof Error && reason.message ? reason.message : '다음 글을 불러오지 못했습니다.';
        setSections((current) =>
          current[key] ? { ...current, [key]: { ...current[key], loadingMore: false, error: message } } : current,
        );
      }
    },
    [roomId, filterOf],
  );

  const posts = keys.flatMap((key) => sections[key]?.items ?? []);
  const columns: Record<string, WorkspacePostsSection> = {};
  if (mode === 'columns') keys.forEach((key) => { columns[key] = summarize(sections[key]); });
  const flat = summarize(sections[FLAT]);

  const reload = useCallback(() => reloadRef.current(), []);

  // 글·댓글은 저장됐는데 첨부 업로드만 실패할 수 있으므로 성공·실패와 관계없이 다시 불러온다.
  // 변경 함수는 실패를 호출한 쪽(알림/다이얼로그)이 보여주도록 그대로 던진다.
  const mutate = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    try {
      return await action();
    } finally {
      await reloadRef.current();
      setRevision((value) => value + 1);
    }
  }, []);

  const createPost = useCallback(
    (input: NewPostInput) => {
      if (roomId === null) return Promise.reject(new Error('방을 선택하세요.'));
      return mutate(() => createPostRequest({ roomId, title: input.title, body: input.body, columnId: input.columnId, files: input.files, ...(input.values ? { values: input.values } : {}) }));
    },
    [mutate, roomId],
  );

  const updatePost = useCallback(
    async (postId: string, input: NewPostInput) => {
      await mutate(() => updatePostRequest(postId, input));
    },
    [mutate],
  );

  const deletePost = useCallback(
    async (postId: string) => {
      await mutate(() => deletePostRequest(postId));
    },
    [mutate],
  );

  const updateValues = useCallback(
    async (postId: string, values: Record<string, unknown>, updatedAt?: string) => {
      await mutate(() => updateValuesRequest(postId, values, updatedAt));
    },
    [mutate],
  );

  const movePost = useCallback(
    async (postId: string, columnId: string | null) => {
      await mutate(() => movePostRequest(postId, columnId));
    },
    [mutate],
  );

  const addComment = useCallback(
    async (
      postId: string,
      parentCommentId: string | null,
      body: string,
      files: File[] = [],
      mentionedUserIds: number[] = [],
      mentionAll = false,
    ) => {
      await mutate(() => addCommentRequest(postId, parentCommentId, body, files, mentionedUserIds, mentionAll, () => void reloadRef.current()));
    },
    [mutate],
  );

  const updateComment = useCallback(
    async (postId: string, commentId: string, body: string, files: File[] = [], mentionedUserIds?: number[], mentionAll?: boolean) => {
      await mutate(() => updateCommentRequest(postId, commentId, body, files, () => void reloadRef.current(), mentionedUserIds, mentionAll));
    },
    [mutate],
  );

  const deleteComment = useCallback(
    async (postId: string, commentId: string) => {
      await mutate(() => deleteCommentRequest(postId, commentId));
    },
    [mutate],
  );

  return { posts, flat, columns, loadMore, loading, error, reload, createPost, updatePost, updateValues, revision, deletePost, movePost, addComment, updateComment, deleteComment };
}
