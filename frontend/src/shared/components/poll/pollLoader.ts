import { fetchPolls } from './poll.service';
import type { PollOwnerType, PollVO } from './types';

type Waiter = {
  ownerId: number;
  resolve: (polls: PollVO[]) => void;
  reject: (error: unknown) => void;
};

const pendingByType = new Map<PollOwnerType, Waiter[]>();

const MAX_OWNER_IDS_PER_REQUEST = 50;

async function flush(ownerType: PollOwnerType) {
  const waiters = pendingByType.get(ownerType) ?? [];
  pendingByType.delete(ownerType);
  const ownerIds = Array.from(new Set(waiters.map((waiter) => waiter.ownerId)));
  const chunks: number[][] = [];
  for (let index = 0; index < ownerIds.length; index += MAX_OWNER_IDS_PER_REQUEST) {
    chunks.push(ownerIds.slice(index, index + MAX_OWNER_IDS_PER_REQUEST));
  }
  await Promise.all(
    chunks.map(async (chunk) => {
      const chunkWaiters = waiters.filter((waiter) => chunk.includes(waiter.ownerId));
      try {
        const polls = await fetchPolls(ownerType, chunk);
        chunkWaiters.forEach((waiter) =>
          waiter.resolve(polls.filter((poll) => poll.ownerId === waiter.ownerId)),
        );
      } catch (error) {
        chunkWaiters.forEach((waiter) => waiter.reject(error));
      }
    }),
  );
}

/**
 * 한 대상의 투표·설문을 조회한다. 같은 작업(마이크로태스크) 안의 요청은 대상 종류별로 묶어
 * 한 번의 묶음 조회로 보낸다. 같은 화면의 여러 카드가 각각 호출해도 요청은 1회다.
 */
export function loadPollsForOwner(ownerType: PollOwnerType, ownerId: number): Promise<PollVO[]> {
  return new Promise((resolve, reject) => {
    let waiters = pendingByType.get(ownerType);
    if (!waiters) {
      waiters = [];
      pendingByType.set(ownerType, waiters);
      queueMicrotask(() => {
        void flush(ownerType);
      });
    }
    waiters.push({ ownerId, resolve, reject });
  });
}

const POLLS_CHANGED_EVENT = 'erp:polls-changed';

export type PollsChangedDetail = {
  ownerType: PollOwnerType;
  ownerId: number;
  /** 저장 응답처럼 최신 목록이 있으면 다시 조회하지 않고 그대로 쓴다. */
  polls?: PollVO[];
};

/** 작성 창 저장 등으로 대상의 투표·설문이 바뀌었음을 같은 화면의 카드에 알린다. */
export function notifyPollsChanged(ownerType: PollOwnerType, ownerId: number, polls?: PollVO[]) {
  window.dispatchEvent(
    new CustomEvent<PollsChangedDetail>(POLLS_CHANGED_EVENT, { detail: { ownerType, ownerId, polls } }),
  );
}

export function subscribePollsChanged(listener: (detail: PollsChangedDetail) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<PollsChangedDetail>).detail);
  window.addEventListener(POLLS_CHANGED_EVENT, handler);
  return () => window.removeEventListener(POLLS_CHANGED_EVENT, handler);
}
