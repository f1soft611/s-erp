/** 커서 페이징 목록을 보던 건수만큼 처음부터 다시 읽는다. */
export async function reloadPages<T, C>(
  fetchPage: (cursor?: C) => Promise<{ items: T[]; next: C | null }>,
  count: number,
): Promise<{ items: T[]; next: C | null }> {
  const items: T[] = [];
  let cursor: C | undefined;
  let next: C | null;
  do {
    const page = await fetchPage(cursor);
    items.push(...page.items);
    next = page.next;
    cursor = next ?? undefined;
  } while (cursor !== undefined && items.length < count);
  return { items, next };
}
