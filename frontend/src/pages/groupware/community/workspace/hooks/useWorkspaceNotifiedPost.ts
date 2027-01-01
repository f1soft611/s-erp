import { useCallback, useEffect, useRef, useState } from 'react';
import { getPost, locateComment } from '../services/workspace.service';
import type { WorkspacePost } from '../types/workspace.types';

type Options = {
  /** 알림 링크의 `?commentId=`. 값이 새로 생기거나 바뀔 때마다 한 번 처리한다. */
  requestedCommentId: string | null;
  /** 공유 링크(`/s/<code>`)의 글 ID. 값이 새로 생기거나 바뀔 때마다 한 번 처리한다. */
  requestedPostId?: string | null;
  /** 목록에 이미 불러온 글. 목록 밖의 글만 따로 들고 있는다. */
  listedPosts: WorkspacePost[];
  /** 글을 가져온 뒤 방 선택과 상세 패널 열기를 맡긴다. */
  onOpen: (roomId: string, postId: string) => void;
  onError: (message: string) => void;
};

const OPEN_FAILED = '알림의 글을 열지 못했습니다.';

/**
 * 멘션 알림에서 넘어온 댓글이 달린 글을 단건으로 가져온다.
 * 글이 최신 20건 밖이어도 상세 패널을 열 수 있게 하며, 목록이 다시 조회되면 단건도 최신으로 맞춘다.
 */
export function useWorkspaceNotifiedPost({ requestedCommentId, requestedPostId = null, listedPosts, onOpen, onError }: Options) {
  const [post, setPost] = useState<WorkspacePost | null>(null);
  const handlersRef = useRef({ onOpen, onError });
  useEffect(() => {
    handlersRef.current = { onOpen, onError };
  }, [onOpen, onError]);

  useEffect(() => {
    if (!requestedCommentId) return undefined;
    let active = true;
    locateComment(requestedCommentId)
      .then(async (location) => {
        const fetched = await getPost(location.postId);
        if (!active) return;
        setPost(fetched);
        handlersRef.current.onOpen(location.roomId, fetched.id);
      })
      .catch((reason: unknown) => {
        if (active) handlersRef.current.onError(reason instanceof Error && reason.message ? reason.message : OPEN_FAILED);
      });
    return () => {
      active = false;
    };
  }, [requestedCommentId]);

  useEffect(() => {
    if (!requestedPostId) return undefined;
    let active = true;
    getPost(requestedPostId)
      .then((fetched) => {
        if (!active) return;
        setPost(fetched);
        handlersRef.current.onOpen(fetched.roomId, fetched.id);
      })
      .catch((reason: unknown) => {
        if (active) handlersRef.current.onError(reason instanceof Error && reason.message ? reason.message : '공유된 글을 열지 못했습니다.');
      });
    return () => {
      active = false;
    };
  }, [requestedPostId]);

  // 댓글 작성·수정 등으로 목록이 다시 조회되면 목록에 없는 단건 글도 다시 가져온다.
  const postRef = useRef(post);
  useEffect(() => {
    postRef.current = post;
  }, [post]);
  useEffect(() => {
    const current = postRef.current;
    if (!current || listedPosts.some((item) => item.id === current.id)) return undefined;
    let active = true;
    getPost(current.id)
      .then((fresh) => {
        if (active) setPost(fresh);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [listedPosts]);

  const clear = useCallback(() => setPost(null), []);
  /** 목록 밖의 글을 단건으로 가져온다(표 보기의 상세 열기). */
  const open = useCallback(async (postId: string) => {
    setPost(await getPost(postId));
  }, []);
  return { post, clear, open };
}
