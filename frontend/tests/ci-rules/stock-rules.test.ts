import { describe, expect, it } from 'vitest';
import { makeFile } from './helpers';
// @ts-expect-error .mjs 모듈
import * as stock001 from '../../scripts/ci-rules/rules/STOCK-001.mjs';
// @ts-expect-error .mjs 모듈
import * as stock002 from '../../scripts/ci-rules/rules/STOCK-002.mjs';
// @ts-expect-error .mjs 모듈
import { buildStockContext } from '../../scripts/ci-rules/run.mjs';

const MAPPER = 'backend/src/main/resources/egovframework/mapper/let';
const JAVA = 'backend/src/main/java/egovframework/let';
const xml = (body: string) => `<mapper namespace="x">\n${body}\n</mapper>`;
const check001 = (path: string, text: string) => stock001.check(makeFile(path, text), {});
const check002 = (path: string, text: string, biz: string[] = []) =>
  stock002.check(makeFile(path, text), {}, { stockLinkedBizDirs: new Set(biz) });

describe('STOCK-001 재고 테이블 직접 쓰기 금지', () => {
  const outside = `${MAPPER}/materials/receipt/create/R.xml`;
  it('flags UPDATE on tb_stock_onhand outside the engine with the right line', () => {
    const v = check001(outside, xml('<update id="a">\n  UPDATE tb_stock_onhand SET stock_qty = 1\n</update>'));
    expect(v).toHaveLength(1);
    expect(v[0].line).toBe(3);
  });
  it('flags INSERT ... RETURNING inside a <select> tag', () => {
    const v = check001(outside, xml('<select id="a">INSERT INTO public.tb_stock_ledger (a) VALUES (1) RETURNING id</select>'));
    expect(v).toHaveLength(1);
  });
  it('allows the same SQL under mapper/let/stock/ledger/', () => {
    expect(check001(`${MAPPER}/stock/ledger/L.xml`, xml('<update id="a">UPDATE tb_stock_onhand SET x=1</update>'))).toEqual([]);
  });
  it('allows reads, comments, business tables and non-mapper paths', () => {
    expect(check001(outside, xml('<select id="a">SELECT * FROM tb_stock_onhand</select>'))).toEqual([]);
    expect(check001(outside, xml('<!-- INSERT INTO tb_stock_onhand (a) VALUES (1) -->'))).toEqual([]);
    expect(check001(outside, xml('<insert id="a">INSERT INTO tb_stock_opening_dt (a) VALUES (1)</insert>'))).toEqual([]);
    expect(check001('backend/src/main/resources/x.properties', 'UPDATE tb_stock_onhand')).toEqual([]);
    expect(check001(`${JAVA}/a/A.java`, 'UPDATE tb_stock_onhand')).toEqual([]);
  });
});

describe('STOCK-002 재고 이동 가능 쓰기의 연계 확인', () => {
  const recv = `${MAPPER}/materials/receipt/create/R.xml`;
  const arr = `${MAPPER}/materials/arrival/create/A.xml`;
  const ins = '<select id="a">INSERT INTO tb_x_dt (warehouse_id, lot_no, qty) VALUES (1,2,3) RETURNING id</select>';
  it('passes when the business folder has a linked service', () => {
    expect(check002(recv, xml(ins), ['materials/receipt/create'])).toEqual([]);
  });
  it('flags an unlinked business folder and tells how to fix it', () => {
    const v = check002(arr, xml(ins), ['materials/receipt/create']);
    expect(v).toHaveLength(1);
    expect(v[0].message).toContain('exceptions.json');
  });
  it('ignores statements missing warehouse or LOT columns', () => {
    expect(check002(arr, xml('<insert id="a">INSERT INTO tb_x (warehouse_id, qty) VALUES (1,2)</insert>'))).toEqual([]);
    expect(check002(arr, xml('<insert id="a">INSERT INTO tb_x (lot_no, qty) VALUES (1,2)</insert>'))).toEqual([]);
  });
  it('covers UPDATE and DELETE too', () => {
    expect(check002(arr, xml('<update id="a">UPDATE tb_x SET warehouse_id = 1, lot_id = 2</update>'))).toHaveLength(1);
    expect(check002(arr, xml('<delete id="a">DELETE FROM tb_x WHERE warehouse_id = 1 AND lot_no = 2</delete>'))).toHaveLength(1);
  });
  it('skips the engine folder, stock tables (STOCK-001 scope) and comments', () => {
    expect(check002(`${MAPPER}/stock/ledger/L.xml`, xml(ins))).toEqual([]);
    expect(check002(arr, xml('<insert id="a">INSERT INTO tb_stock_onhand (warehouse_id, lot_id) VALUES (1,2)</insert>'))).toEqual([]);
    expect(check002(arr, xml(`<!-- ${ins} -->`))).toEqual([]);
  });
});

describe('buildStockContext', () => {
  const f = (path: string, text: string) => makeFile(path, text);
  const ctx = (files: unknown[]) => buildStockContext(files).stockLinkedBizDirs as Set<string>;
  const code = 'class X { StockLedgerService s; }';
  it('collects the business folder of a service that references StockLedgerService', () => {
    expect([...ctx([f(`${JAVA}/materials/receipt/create/service/impl/X.java`, code)])]).toEqual(['materials/receipt/create']);
  });
  it('ignores references only in controller/domain, in comments, or in the engine itself', () => {
    expect(ctx([f(`${JAVA}/materials/a/controller/X.java`, code)]).size).toBe(0);
    expect(ctx([f(`${JAVA}/materials/a/domain/X.java`, code)]).size).toBe(0);
    expect(ctx([f(`${JAVA}/materials/a/service/X.java`, '// StockLedgerService\nclass X {}')]).size).toBe(0);
    expect(ctx([f(`${JAVA}/stock/ledger/service/StockLedgerService.java`, code)]).size).toBe(0);
  });
});
