export type DocumentShareReference = number | string;

export type SalesLinkKind =
  | 'sales-quotation'
  | 'sales-order'
  | 'sales-delivery-plan'
  | 'sales-delivery'
  | 'sales-statement';

export type ContentShareLink =
  | { kind: 'short'; code: string; href: string }
  | { kind: 'document'; reference: DocumentShareReference; href: string }
  | { kind: 'notice'; token: string; href: string }
  | { kind: SalesLinkKind; id: number; href: string };

export type ContentLink =
  | ContentShareLink
  | { kind: 'external'; url: string };

const DOCUMENT_SHARE_PATH = '/groupware/doc/write';
const NOTICE_SHARE_PATH = '/groupware/community/notice';
const SHARE_TOKEN_PATTERN = /^v1\.[A-Za-z0-9_-]{59}$/;

export type ContentLinkKindRegistration = {
  kind: string;
  label: string;
  parse(url: URL): ContentShareLink | null;
};

const contentLinkKinds = new Map<string, ContentLinkKindRegistration>();

export function registerContentLinkKind(registration: ContentLinkKindRegistration): void {
  contentLinkKinds.set(registration.kind, registration);
}

export function getContentLinkKindLabel(kind: string): string | null {
  return contentLinkKinds.get(kind)?.label ?? null;
}

function parseDocumentLink(url: URL): ContentShareLink | null {
  if (url.pathname !== DOCUMENT_SHARE_PATH) return null;
  if (url.searchParams.has('share')) {
    const token = url.searchParams.get('share') ?? '';
    return url.searchParams.getAll('share').length === 1
      && !url.searchParams.has('documentId')
      && SHARE_TOKEN_PATTERN.test(token)
      ? { kind: 'document', reference: token, href: url.href }
      : null;
  }
  if (url.searchParams.getAll('documentId').length !== 1) return null;
  const rawId = url.searchParams.get('documentId') ?? '';
  if (!/^[1-9]\d*$/.test(rawId)) return null;
  const id = Number(rawId);
  return Number.isSafeInteger(id)
    ? { kind: 'document', reference: id, href: url.href }
    : null;
}

function parseNoticeLink(url: URL): ContentShareLink | null {
  if (url.pathname !== NOTICE_SHARE_PATH) return null;
  const token = url.searchParams.get('share') ?? '';
  return url.searchParams.getAll('share').length === 1
    && url.searchParams.size === 1
    && SHARE_TOKEN_PATTERN.test(token)
    ? { kind: 'notice', token, href: url.href }
    : null;
}

function salesLinkParser(
  kind: SalesLinkKind,
  pathname: string,
  param: string,
): ContentLinkKindRegistration['parse'] {
  return (url) => {
    if (url.pathname !== pathname || url.searchParams.size !== 1
      || url.searchParams.getAll(param).length !== 1) return null;
    const rawId = url.searchParams.get(param) ?? '';
    if (!/^[1-9]\d*$/.test(rawId)) return null;
    const id = Number(rawId);
    return Number.isSafeInteger(id) ? { kind, id, href: url.href } : null;
  };
}

registerContentLinkKind({ kind: 'document', label: '결재 문서', parse: parseDocumentLink });
registerContentLinkKind({ kind: 'notice', label: '공지사항', parse: parseNoticeLink });
// 영업 문서 링크의 단일 원천: 등록(parse)과 생성(build)이 같은 표를 써서 어긋나지 않게 한다.
const SALES_LINK_KINDS = [
  ['sales-quotation', '견적 문서', '/sales/quotation/quotation-status', 'quotationId'],
  ['sales-order', '수주 문서', '/sales/order/status', 'salesOrderId'],
  ['sales-delivery-plan', '출하계획 문서', '/sales/delivery-plan/delivery-plan-status', 'deliveryPlanId'],
  ['sales-delivery', '출하 문서', '/sales/delivery/delivery-status', 'deliveryId'],
  ['sales-statement', '거래명세서 문서', '/sales/delivery/statement-status', 'statementId'],
] as const;

SALES_LINK_KINDS.forEach(([kind, label, pathname, param]) => {
  registerContentLinkKind({ kind, label, parse: salesLinkParser(kind, pathname, param) });
});

export function buildSalesDocumentLink(kind: SalesLinkKind, id: number): string {
  const entry = SALES_LINK_KINDS.find(([candidate]) => candidate === kind);
  if (!entry) throw new Error('지원하지 않는 문서 종류입니다.');
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('문서 번호가 올바르지 않습니다.');
  return `${window.location.origin}${entry[2]}?${entry[3]}=${id}`;
}

function isTrustedShareOrigin(url: URL): boolean {
  if (url.origin === window.location.origin) return true;
  try {
    const configured = new URL(import.meta.env.VITE_SHARE_PUBLIC_ORIGIN ?? '');
    return (configured.protocol === 'https:' || configured.protocol === 'http:')
      && !configured.username && !configured.password
      && configured.pathname === '/' && !configured.search && !configured.hash
      && url.origin === configured.origin;
  } catch {
    return false;
  }
}

export function parseContentShareLink(value: string): ContentShareLink | null {
  try {
    const url = new URL(value, window.location.origin);
    if (!isTrustedShareOrigin(url) || url.username || url.password) return null;
    const short = /^\/s\/((?:[1-9]\d{0,9}~)?[A-Za-z0-9_-]{21}[AQgw])$/.exec(url.pathname);
    if (short && !url.search && !url.hash) return { kind: 'short', code: short[1], href: url.href };
    if (url.origin !== window.location.origin) return null;
    for (const registration of contentLinkKinds.values()) {
      const link = registration.parse(url);
      if (link) return link;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseExternalLinkUrl(value: string): string | null {
  if (!/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    if ((url.protocol !== 'http:' && url.protocol !== 'https:')
      || isTrustedShareOrigin(url) || url.username || url.password) return null;
    const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
    if (hostname === 'localhost' || hostname.endsWith('.localhost')
      || hostname.endsWith('.local') || hostname.endsWith('.internal')
      || hostname === '127.0.0.1' || hostname === '[::1]') return null;
    const defaultPort = url.protocol === 'https:' ? '443' : '80';
    if (url.port && url.port !== defaultPort) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

export function extractContentShareLinks(html: string): ContentLink[] {
  if (typeof DOMParser === 'undefined') return [];
  const document = new DOMParser().parseFromString(html, 'text/html');
  document.querySelectorAll('script, style').forEach((element) => element.remove());
  const candidates = [
    ...Array.from(document.querySelectorAll('a[href]'), (anchor) => anchor.getAttribute('href') ?? ''),
  ];
  const textNodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (textNodes.nextNode()) {
    if (textNodes.currentNode.parentElement?.closest('a')) continue;
    candidates.push(...((textNodes.currentNode.textContent ?? '').match(/https?:\/\/[^\s<>"']+/gi) ?? [])
      .map((value) => value.replace(/[.,;!?)\]}]+$/, '')));
  }

  const links = new Map<string, ContentLink>();
  candidates.forEach((candidate) => {
    const internal = parseContentShareLink(candidate);
    if (internal) {
      const key = `${internal.kind}:${internal.href}`;
      links.set(key, internal);
      return;
    }
    const external = parseExternalLinkUrl(candidate);
    if (external) links.set(`external:${external}`, { kind: 'external', url: external });
  });
  return Array.from(links.values());
}

export function extractExternalLinkUrls(html: string): string[] {
  return extractContentShareLinks(html)
    .filter((link): link is Extract<ContentLink, { kind: 'external' }> => link.kind === 'external')
    .map((link) => link.url);
}
