import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentPrintDialog } from '../src/shared/components/document-print/DocumentPrintDialog';
import { formatPrintDate, formatPrintDateTime } from '../src/shared/components/document-print/formatPrintDate';
import type { PrintDocument } from '../src/shared/components/document-print/types';
import { apiGet } from '../src/shared/services/apiClient';

vi.mock('../src/shared/services/apiClient', () => ({ apiGet: vi.fn() }));

const data: PrintDocument = {
  title: '수주서',
  documentNo: 'SO-1',
  subtitle: '예시상사',
  stampGroups: [],
  fields: [{ label: '거래처', value: '예시상사' }, { label: '비고', value: '분할 납품', wide: true }],
  tables: [{
    title: '수주 품목 (1건)',
    columns: [{ key: 'name', label: '품목명' }, { key: 'total', label: '합계', align: 'right' }],
    rows: [{ name: '제품 A', total: '1,000' }],
    footer: { label: '총 합계', columnKey: 'total', value: '1,000' },
  }],
  bodyHtml: '<p>본문 내용</p>',
  attachments: ['요청서.pdf'],
  appendixTables: [{ title: '결재 의견', columns: [{ key: 'c', label: '의견' }], rows: [{ c: '확인' }] }],
};

const host = () => document.querySelector('.doc-print-host') as HTMLElement;

const printButton = () => screen.getByRole('button', { name: '인쇄' }) as HTMLButtonElement;
/** 출력자 이름까지 불러와 인쇄할 수 있게 될 때까지 기다린다. */
const ready = () => waitFor(() => expect(printButton().disabled).toBe(false));

beforeEach(() => {
  localStorage.setItem('s-erp-auth', JSON.stringify({ userId: 'login-1' }));
  vi.mocked(apiGet).mockReset().mockResolvedValue({ name: '홍출력' });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('DocumentPrintDialog', () => {
  it('미리보기와 인쇄 영역에 제목·번호·항목·표·합계·첨부를 순서대로 그린다', async () => {
    render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
    await ready();
    const dialog = screen.getByRole('dialog');
    for (const area of [dialog, host()]) {
      const text = area.textContent ?? '';
      for (const expected of ['수주서', 'SO-1', '분할 납품', '제품 A', '총 합계', '요청서.pdf', '출력:']) {
        expect(text).toContain(expected);
      }
      const order = ['수주 품목 (1건)', '본문 내용', '첨부파일', '결재 의견'].map((part) => text.indexOf(part));
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(order[0]).toBeGreaterThanOrEqual(0);
    }
  });

  it('결재란이 없으면 그리지 않고, 빈 첨부·빈 표 문구를 처리한다', async () => {
    render(<DocumentPrintDialog
      data={{ ...data, attachments: [], appendixTables: [], tables: [{ ...data.tables[0], rows: [], footer: undefined, emptyText: '품목이 없습니다.' }] }}
      onClose={() => undefined}
    />);
    await ready();
    expect(host().querySelector('.doc-print-stamps')).toBeNull();
    expect(host().textContent).not.toContain('첨부파일');
    expect(within(host()).getByText('품목이 없습니다.')).toBeTruthy();
  });

  it.each([[1200, 600, '0.5'], [600, 600, '']])(
    '본문이 용지보다 넓으면(%i/%i) 폭에 맞게 축소한다',
    async (scrollWidth, clientWidth, zoom) => {
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth);
      render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
      await ready();
      const fits = document.querySelectorAll<HTMLElement>('.doc-print-body-fit');
      expect(fits).toHaveLength(2);
      fits.forEach((fit) => expect(fit.style.zoom).toBe(zoom));
    },
  );

  it('결재란은 화면처럼 원형 도장(이미지 또는 상태 문구)과 이름을 그린다', async () => {
    render(<DocumentPrintDialog
      data={{ ...data, stampGroups: [{ label: '결재', cells: [
        { head: '기안', name: '홍길동', date: '12-28' },
        { head: '영업부', name: '김팀장', seal: { tone: 'success', label: '승인', image: 'data:image/png;base64,AA==' }, date: '12-28' },
        { head: '결재', name: '이부장', seal: { tone: 'neutral', label: '대기' }, date: '' },
      ] }] }}
      onClose={() => undefined}
    />);
    await ready();
    const cells = host().querySelectorAll<HTMLElement>('.doc-print-stamp-cell');
    expect(cells[0].querySelector('.doc-print-seal')).toBeNull();
    expect(cells[1].querySelector('.doc-print-seal[data-tone="success"] img[alt="김팀장 도장"]')).toBeTruthy();
    expect(cells[2].querySelector('.doc-print-seal[data-tone="neutral"]')?.textContent).toBe('대기');
    expect([...cells].map((cell) => cell.querySelector('.doc-print-stamp-name')?.textContent)).toEqual(['홍길동', '김팀장', '이부장']);
  });

  it('준비 중이면 이유를 알리고 인쇄를 막으며, Ctrl+P 로도 문서가 나오지 않는다', () => {
    render(<DocumentPrintDialog data={data} onClose={() => undefined} pendingReason="첨부파일을 불러오는 중입니다." />);
    expect((screen.getByRole('button', { name: '인쇄' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('dialog').textContent).toContain('첨부파일을 불러오는 중입니다.');
    expect(host().textContent).toContain('첨부파일을 불러오는 중입니다.');
    expect(host().textContent).not.toContain('SO-1');
  });

  it.each([
    ['이름', () => Promise.resolve({ name: '홍출력' }), '홍출력'],
    ['이름 없음', () => Promise.resolve({ name: ' ' }), 'login-1'],
    ['조회 실패', () => Promise.reject(new Error('x')), 'login-1'],
  ])('하단 출력자는 이름이고, 못 구하면 아이디다(%s)', async (_, response, expected) => {
    vi.mocked(apiGet).mockImplementation(response);
    render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
    expect(printButton().disabled).toBe(true);
    await ready();
    expect(apiGet).toHaveBeenCalledWith('/api/v1/users/me/profile');
    expect(host().querySelector('.doc-print-by')?.textContent).toContain(`출력: ${expected} ·`);
  });

  it('줄바꿈 칸(wrap)은 폭을 가진 상자에 담는다', async () => {
    render(<DocumentPrintDialog
      data={{ ...data, tables: [{ title: '표', columns: [{ key: 's', label: '진행상태', align: 'center', wrap: true }], rows: [{ s: '아주 긴 진행상태' }] }] }}
      onClose={() => undefined}
    />);
    await ready();
    expect(host().querySelector('td .doc-print-wrap')?.textContent).toBe('아주 긴 진행상태');
  });

  it('인쇄를 누르면 window.print를 호출하고, error는 알리되 인쇄를 막지 않는다', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    render(<DocumentPrintDialog data={data} onClose={() => undefined} error="첨부파일을 불러오지 못했습니다." />);
    await ready();
    expect(screen.getByRole('alert').textContent).toContain('첨부파일을 불러오지 못했습니다.');
    fireEvent.click(screen.getByRole('button', { name: '인쇄' }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  const respond = (logo: () => Promise<unknown>) => vi.mocked(apiGet).mockImplementation(
    (url: string) => (url === '/api/v1/co/master/company/logo' ? logo() : Promise.resolve({ name: '홍출력' })),
  );

  it('회사 로고가 있으면 좌측 상단 머리줄 제목 앞에 넣는다', async () => {
    respond(() => Promise.resolve({ item: { logoImage: 'data:image/png;base64,AA==' } }));
    render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
    await ready();
    const title = host().querySelector('.doc-print-running span') as HTMLElement;
    expect(title.firstElementChild?.getAttribute('alt')).toBe('회사 로고');
    expect(title.firstElementChild?.getAttribute('src')).toBe('data:image/png;base64,AA==');
    expect(title.textContent).toBe('수주서 · 예시상사');
    expect(host().querySelector('.doc-print-title img')).toBeNull();
  });

  it('회사 로고가 없으면 로고 자리를 만들지 않는다', async () => {
    respond(() => Promise.resolve({ item: { logoImage: null } }));
    render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
    await ready();
    expect(host().querySelector('img[alt="회사 로고"]')).toBeNull();
  });

  it('회사 로고를 불러오는 동안에는 인쇄를 막는다', async () => {
    let finish: (value: unknown) => void = () => undefined;
    respond(() => new Promise((resolve) => { finish = resolve; }));
    render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
    await waitFor(() => expect(screen.getByRole('dialog').textContent).toContain('회사 로고를 불러오는 중입니다.'));
    expect(printButton().disabled).toBe(true);
    finish({ item: { logoImage: null } });
    await ready();
  });

  it('열린 동안에만 body 클래스와 @page 스타일이 있다', () => {
    const view = render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
    expect(document.body.classList.contains('doc-printing')).toBe(true);
    expect(document.querySelector('style[data-doc-print-page]')?.textContent).toContain('@page');
    view.unmount();
    expect(document.body.classList.contains('doc-printing')).toBe(false);
    expect(document.querySelector('style[data-doc-print-page]')).toBeNull();
  });
});

describe('formatPrintDate', () => {
  it('로컬 시각으로 표시하고 빈 값·해석 불가는 빈 문자열이다', () => {
    expect(formatPrintDateTime('2026-12-28 09:05:00')).toBe('2026-12-28 09:05');
    expect(formatPrintDate('2026-12-28 09:05:00')).toBe('12-28');
    expect(formatPrintDateTime(null)).toBe('');
    expect(formatPrintDate('x')).toBe('');
  });
});
