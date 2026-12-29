import { useCallback, useLayoutEffect, useRef } from 'react';
import type { PrintDocument, PrintStampGroup, PrintTable } from './types';

function Stamps({ groups }: { groups: PrintStampGroup[] }) {
  return (
    <div className="doc-print-stamps">
      {groups.map((group) => (
        <div className="doc-print-stamp-group" key={group.label}>
          <div className="doc-print-stamp-label">{group.label}</div>
          {group.cells.map((cell, index) => (
            <div className="doc-print-stamp-cell" key={index}>
              <div className="doc-print-stamp-head">{cell.head}</div>
              <div className="doc-print-stamp-body">
                {cell.seal ? (
                  <div className="doc-print-seal" data-tone={cell.seal.tone}>
                    {cell.seal.image ? <img src={cell.seal.image} alt={`${cell.name} 도장`} /> : cell.seal.label}
                  </div>
                ) : null}
              </div>
              <div className="doc-print-stamp-name">{cell.name}</div>
              <div className="doc-print-stamp-date">{cell.date}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/*
 * 편집기에 붙여넣은 서식은 고정 폭(px)이라 CSS 로 줄지 않는다.
 * 실제 폭을 재서 본문 전체를 용지 폭에 맞게 축소한다(이미지는 늦게 크기가 정해지므로 불러올 때 다시 잰다).
 */
function Body({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const fit = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    element.style.zoom = '';
    const { scrollWidth, clientWidth } = element;
    if (clientWidth > 0 && scrollWidth > clientWidth) element.style.zoom = String(clientWidth / scrollWidth);
  }, []);
  useLayoutEffect(fit, [fit, html]);

  return (
    <div className="doc-print-body" onLoadCapture={fit}>
      {/* 본문은 저장할 때 서버에서 정화한 HTML 이다(상세 화면도 그대로 표시한다). */}
      <div ref={ref} className="doc-print-body-fit" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

function DataTable({ table }: { table: PrintTable }) {
  const footerIndex = table.footer
    ? table.columns.findIndex((column) => column.key === table.footer?.columnKey)
    : -1;
  return (
    <section>
      <h2 className="doc-print-heading">{table.title}</h2>
      <table className="doc-print-table">
        <thead>
          <tr>{table.columns.map((column) => <th key={column.key} data-align={column.align}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={index}>
              {table.columns.map((column) => (
                <td key={column.key} data-align={column.align}>
                  {column.wrap ? <div className="doc-print-wrap">{row[column.key]}</div> : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
          {table.rows.length === 0 && table.emptyText
            ? <tr><td colSpan={table.columns.length} data-align="center">{table.emptyText}</td></tr>
            : null}
          {table.footer && footerIndex > 0 ? (
            <tr>
              <th colSpan={footerIndex} data-align="right">{table.footer.label}</th>
              <td data-align="right"><strong>{table.footer.value}</strong></td>
              {table.columns.length > footerIndex + 1
                ? <td colSpan={table.columns.length - footerIndex - 1} />
                : null}
            </tr>
          ) : null}
        </tbody>
      </table>
    </section>
  );
}

/** 출력 용지. 바깥 표의 thead 는 인쇄할 때 모든 페이지에 머리줄을 반복하기 위한 것이다. */
export function PrintSheet({ data, printedBy, printedAt, logoImage = '' }: {
  data: PrintDocument;
  printedBy: string;
  printedAt: string;
  logoImage?: string;
}) {
  return (
    <div className="doc-print-sheet">
      <table className="doc-print-frame">
        <thead>
          <tr><td>
            <div className="doc-print-running">
              <span>
                {logoImage ? <img className="doc-print-logo" src={logoImage} alt="회사 로고" /> : null}
                {[data.title, data.subtitle].filter(Boolean).join(' · ')}
              </span>
              <span>{data.documentNo}</span>
            </div>
          </td></tr>
        </thead>
        <tbody>
          <tr><td>
            {data.stampGroups.length > 0 ? <Stamps groups={data.stampGroups} /> : null}
            <h1 className="doc-print-title">{data.title}</h1>
            <div className="doc-print-no">{data.documentNo}</div>
            <dl className="doc-print-fields">
              {data.fields.map((field) => (
                <div key={field.label} className={field.wide ? 'wide' : undefined}>
                  <dt>{field.label}</dt>
                  <dd>{field.value}</dd>
                </div>
              ))}
            </dl>
            {data.tables.map((table) => <DataTable key={table.title} table={table} />)}
            {data.bodyHtml ? <Body html={data.bodyHtml} /> : null}
            {data.attachments.length > 0 ? (
              <section>
                <h2 className="doc-print-heading">첨부파일</h2>
                <ul className="doc-print-files">
                  {data.attachments.map((name, index) => <li key={index}>{name}</li>)}
                </ul>
              </section>
            ) : null}
            {data.appendixTables.map((table) => <DataTable key={table.title} table={table} />)}
            <div className="doc-print-by">출력: {printedBy} · {printedAt}</div>
          </td></tr>
        </tbody>
      </table>
    </div>
  );
}
