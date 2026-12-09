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
  it.each([
    ['other schema', 'UPDATE inventory.tb_stock_onhand SET x=1'],
    ['quoted identifiers', 'UPDATE "inventory"."tb_stock_onhand" SET x=1'],
    ['CDATA', '<![CDATA[ UPDATE tb_stock_onhand SET x=1 ]]>'],
    ['SQL comment', '-- note\nUPDATE tb_stock_onhand SET x=1'],
    ['CTE', 'WITH x AS (SELECT 1) INSERT INTO tb_stock_onhand (x) SELECT * FROM x'],
    ['second branch', '<choose><when test="a">SELECT 1</when><otherwise>UPDATE tb_stock_onhand SET x=1</otherwise></choose>'],
  ])('flags stock table write in %s', (_name, sql) => {
    expect(check001(outside, xml(`<select id="a">${sql}</select>`))).not.toEqual([]);
  });
  it('does not exempt a similarly named directory outside the engine', () => {
    expect(check001(`${MAPPER}/stock/ledger_extra/L.xml`, xml('<update id="a">UPDATE tb_stock_onhand SET x=1</update>'))).toHaveLength(1);
  });
  it('blocks an unresolved SQL fragment', () => {
    expect(check001(outside, xml('<update id="a"><include refid="missing"/></update>'))).not.toEqual([]);
  });
  it('resolves a local SQL fragment and detects its write', () => {
    expect(check001(outside, xml('<sql id="write">UPDATE tb_stock_onhand SET x=1</sql><update id="a"><include refid="write"/></update>'))).toHaveLength(1);
  });
  it('ignores SQL writes in literals and comments', () => {
    expect(check001(outside, xml("<select id=\"a\">SELECT 'UPDATE tb_stock_onhand SET x=1' /* DELETE FROM tb_stock_ledger */</select>"))).toEqual([]);
  });
  it('blocks cyclic fragments', () => {
    expect(check001(outside, xml('<sql id="a"><include refid="a"/></sql><update id="x"><include refid="a"/></update>'))).not.toEqual([]);
  });
  it.each([
    'UPDATE ONLY public.tb_stock_onhand SET x=1',
    'DELETE FROM ONLY public.tb_stock_onhand',
    'MERGE INTO public.tb_stock_onhand AS t USING source AS s ON true WHEN MATCHED THEN UPDATE SET x=1',
    'UPDATE catalog.public.tb_stock_onhand SET x=1',
  ])('flags additional stock write forms: %s', (sql) => {
    expect(check001(outside, xml(`<select id="a">${sql}</select>`))).not.toEqual([]);
  });
  it('blocks writes whose target is dynamic', () => {
    expect(check001(outside, xml('<select id="a">UPDATE #{table} SET x=1</select>'))).not.toEqual([]);
  });
  it('classifies MERGE against the actual target rather than reporting it as unknown', () => {
    const merge = (table: string) => `<select id="a">MERGE INTO ${table} AS t USING source AS s ON true WHEN MATCHED THEN UPDATE SET x=1</select>`;
    expect(check001(outside, xml(merge('public.tb_stock_onhand')))[0].message).toContain('직접 쓰기');
    expect(check001(outside, xml(merge('public.other_table')))).toEqual([]);
  });
  it('ignores a write inside a dollar-quoted SQL literal', () => {
    expect(check001(outside, xml('<select id="a">SELECT $$UPDATE tb_stock_onhand SET x=1$$</select>'))).toEqual([]);
  });
  it('resolves a fragment from another mapper namespace', () => {
    const source = makeFile(`${MAPPER}/common/F.xml`, '<mapper namespace="common"><sql id="write">UPDATE tb_stock_onhand SET x=1</sql></mapper>');
    const target = makeFile(outside, xml('<update id="a"><include refid="common.write"/></update>'));
    expect(stock001.check(target, {}, { stockMapperFiles: [source, target] })).toHaveLength(1);
    expect(stock001.check(target, {}, { stockMapperFiles: [source, target] })[0].message).toContain('직접 쓰기');
  });
  it('checks each dynamic table branch rather than concatenating targets', () => {
    const body = 'UPDATE <choose><when test="a">other_table</when><otherwise>tb_stock_onhand</otherwise></choose> SET x=1';
    const hits = check001(outside, xml(`<update id="a">${body}</update>`));
    expect(hits.some((hit: { message: string }) => hit.message.includes('직접 쓰기'))).toBe(true);
  });
  it('blocks unsupported SQL commands in a select tag', () => {
    expect(check001(outside, xml('<select id="a">CALL unknown_procedure()</select>'))).not.toEqual([]);
    expect(check001(outside, xml('<select id="a">UNKNOWN_COMMAND x</select>'))).not.toEqual([]);
  });
  it('blocks conditional pieces of a write target', () => {
    const body = 'UPDATE tb_<if test="a">stock_onhand</if> SET x=1';
    expect(check001(outside, xml(`<update id="a">${body}</update>`))).not.toEqual([]);
  });
  it('blocks dynamically constructed write commands in a select', () => {
    const body = 'INSERT <if test="a">INTO</if> tb_stock_onhand (x) VALUES (1)';
    expect(check001(outside, xml(`<select id="a">${body}</select>`))).not.toEqual([]);
  });
  it('blocks unsupported statements following a query', () => {
    expect(check001(outside, xml('<select id="a">SELECT 1; DROP TABLE tb_stock_onhand</select>'))).not.toEqual([]);
  });
  it('ignores a quoted identifier containing a write keyword', () => {
    expect(check001(outside, xml('<select id="a">SELECT "UPDATE tb_stock_onhand" FROM t</select>'))).toEqual([]);
  });
  it('ignores SQL writes inside escaped strings and nested comments', () => {
    const body = String.raw`SELECT E'it\'s UPDATE tb_stock_onhand SET x=1' /* outer /* inner */ DELETE FROM tb_stock_ledger */`;
    expect(check001(outside, xml(`<select id="a">${body}</select>`))).toEqual([]);
  });
  it('blocks an unterminated SQL literal', () => {
    expect(check001(outside, xml("<select id=\"a\">SELECT 'incomplete</select>"))).not.toEqual([]);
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
  it('flags a write in a later dynamic branch', () => {
    const body = '<choose><when test="a">SELECT 1</when><otherwise>INSERT INTO app.tb_x (warehouse_id, lot_id) VALUES (1, 2)</otherwise></choose>';
    expect(check002(arr, xml(`<select id="a">${body}</select>`))).toHaveLength(1);
  });
  it('blocks unresolved fragments even when the business folder is linked', () => {
    expect(check002(arr, xml('<update id="a"><include refid="missing"/></update>'), ['materials/arrival/create'])).not.toEqual([]);
  });
});

describe('buildStockContext', () => {
  const f = (path: string, text: string) => makeFile(path, text);
  const ctx = (files: unknown[]) => buildStockContext(files).stockLinkedBizDirs as Set<string>;
  const code = 'class X { StockLedgerService s; void record() { s.post(null); } }';
  it('collects the business folder of a service that posts stock', () => {
    expect([...ctx([f(`${JAVA}/materials/receipt/create/service/impl/X.java`, code)])]).toEqual(['materials/receipt/create']);
  });
  it('does not count a service declaration without a stock write call', () => {
    expect(ctx([f(`${JAVA}/materials/a/service/X.java`, 'class X { StockLedgerService s; void read() { s.listActiveBySource(null, null, null); } }')]).size).toBe(0);
  });
  it('ignores references only in controller/domain, in comments, or in the engine itself', () => {
    expect(ctx([f(`${JAVA}/materials/a/controller/X.java`, code)]).size).toBe(0);
    expect(ctx([f(`${JAVA}/materials/a/domain/X.java`, code)]).size).toBe(0);
    expect(ctx([f(`${JAVA}/materials/a/service/X.java`, '// StockLedgerService\nclass X {}')]).size).toBe(0);
    expect(ctx([f(`${JAVA}/stock/ledger/service/StockLedgerService.java`, code)]).size).toBe(0);
  });
});
