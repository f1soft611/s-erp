import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocumentPrintDialog } from '../src/shared/components/document-print/DocumentPrintDialog';
import { formatPrintDate, formatPrintDateTime } from '../src/shared/components/document-print/formatPrintDate';
import type { PrintDocument } from '../src/shared/components/document-print/types';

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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DocumentPrintDialog', () => {
  it('미리보기와 인쇄 영역에 제목·번호·항목·표·합계·첨부를 순서대로 그린다', () => {
    render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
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

  it('결재란이 없으면 그리지 않고, 빈 첨부·빈 표 문구를 처리한다', () => {
    render(<DocumentPrintDialog
      data={{ ...data, attachments: [], appendixTables: [], tables: [{ ...data.tables[0], rows: [], footer: undefined, emptyText: '품목이 없습니다.' }] }}
      onClose={() => undefined}
    />);
    expect(host().querySelector('.doc-print-stamps')).toBeNull();
    expect(host().textContent).not.toContain('첨부파일');
    expect(within(host()).getByText('품목이 없습니다.')).toBeTruthy();
  });

  it.each([[1200, 600, '0.5'], [600, 600, '']])(
    '본문이 용지보다 넓으면(%i/%i) 폭에 맞게 축소한다',
    (scrollWidth, clientWidth, zoom) => {
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth);
      render(<DocumentPrintDialog data={data} onClose={() => undefined} />);
      const fits = document.querySelectorAll<HTMLElement>('.doc-print-body-fit');
      expect(fits).toHaveLength(2);
      fits.forEach((fit) => expect(fit.style.zoom).toBe(zoom));
    },
  );

  it('결재란의 도장·이름·상태를 그린다', () => {
    render(<DocumentPrintDialog
      data={{ ...data, stampGroups: [{ label: '결재', cells: [
        { head: '기안', name: '홍길동', date: '12-28' },
        { head: '영업부', name: '김팀장', stampImage: 'data:image/png;base64,AA==', date: '12-28' },
        { head: '결재', name: '', date: '', statusText: '반려' },
      ] }] }}
      onClose={() => undefined}
    />);
    const stamps = host().querySelector('.doc-print-stamps') as HTMLElement;
    expect(stamps.textContent).toContain('홍길동');
    expect(stamps.textContent).toContain('반려');
    expect(stamps.querySelector('img[alt="김팀장 도장"]')).toBeTruthy();
  });

  it('준비 중이면 이유를 알리고 인쇄를 막으며, Ctrl+P 로도 문서가 나오지 않는다', () => {
    render(<DocumentPrintDialog data={data} onClose={() => undefined} pendingReason="첨부파일을 불러오는 중입니다." />);
    expect((screen.getByRole('button', { name: '인쇄' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('dialog').textContent).toContain('첨부파일을 불러오는 중입니다.');
    expect(host().textContent).toContain('첨부파일을 불러오는 중입니다.');
    expect(host().textContent).not.toContain('SO-1');
  });

  it('줄바꿈 칸(wrap)은 폭을 가진 상자에 담는다', () => {
    render(<DocumentPrintDialog
      data={{ ...data, tables: [{ title: '표', columns: [{ key: 's', label: '진행상태', align: 'center', wrap: true }], rows: [{ s: '아주 긴 진행상태' }] }] }}
      onClose={() => undefined}
    />);
    expect(host().querySelector('td .doc-print-wrap')?.textContent).toBe('아주 긴 진행상태');
  });

  it('인쇄를 누르면 window.print를 호출하고, error는 알리되 인쇄를 막지 않는다', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    render(<DocumentPrintDialog data={data} onClose={() => undefined} error="첨부파일을 불러오지 못했습니다." />);
    expect(screen.getByRole('alert').textContent).toContain('첨부파일을 불러오지 못했습니다.');
    fireEvent.click(screen.getByRole('button', { name: '인쇄' }));
    expect(print).toHaveBeenCalledTimes(1);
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
