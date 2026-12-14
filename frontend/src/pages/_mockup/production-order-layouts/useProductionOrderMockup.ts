import {
  useCallback, useMemo, useRef, useState,
} from 'react';
import type { F1GridRef } from '../../../shared/components/f1-grid';
import { buildMockBom, INITIAL_PACKAGING_ROWS } from './mockData';
import type { BomRow, PackagingRow, ProcessPlanRow } from './types';

let extraRowSeq = 0;

/** 목업 전용 제품 추가 후보(품목 직접추가 버튼을 누르면 순서대로 하나씩 더해진다). 품목관리의 나머지 [가상] 초콜릿 바 품규. */
const EXTRA_CANDIDATES: Omit<PackagingRow, 'rowId'>[] = [
  {
    productCode: '000138', productName: '[가상] 밀크40 바 100g', spec: '100g / 개별 포장', unit: 'EA',
    customerName: '직접선택(수주 무관)', groupCode: '000132', groupName: '[가상] 밀크40 초콜릿 베이스',
    qty: 800, plateQty: 200, deliveryDt: '2026-12-11', remark: '직접 추가',
  },
  {
    productCode: '000139', productName: '[가상] 화이트 바 50g', spec: '50g / 개별 포장', unit: 'EA',
    customerName: '직접선택(수주 무관)', groupCode: '000133', groupName: '[가상] 화이트 초콜릿 베이스',
    qty: 1500, plateQty: 400, deliveryDt: '2026-12-11', remark: '직접 추가',
  },
];

export function useProductionOrderMockup() {
  const [productionDt, setProductionDt] = useState('2026-12-11');
  const [materialSearchTerm, setMaterialSearchTerm] = useState('');
  const [packagingRows, setPackagingRows] = useState<PackagingRow[]>(INITIAL_PACKAGING_ROWS);
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  const [processPlanRows, setProcessPlanRows] = useState<ProcessPlanRow[]>([]);
  const [bomRows, setBomRows] = useState<BomRow[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const prevSelectedRef = useRef<Set<string | number>>(new Set());
  const packagingGridRef = useRef<F1GridRef<PackagingRow>>(null);

  /** 품번·품목명·규격·품군을 한 번에 훑는 통합검색. 포장계획 목록 표시만 줄이고, 선택·생성 로직은 전체 행을 그대로 쓴다. */
  const filteredPackagingRows = useMemo(() => {
    const keyword = materialSearchTerm.trim().toLowerCase();
    if (!keyword) return packagingRows;
    return packagingRows.filter((row) => [row.productCode, row.productName, row.spec, row.groupName]
      .some((value) => value.toLowerCase().includes(keyword)));
  }, [packagingRows, materialSearchTerm]);

  /**
   * 행 하나를 체크하면 같은 품군(반제품)인 다른 행도 함께 체크된다. 해제는 그대로 둔다.
   * F1Grid는 체크 상태를 내부에서 관리하므로(controlled prop 없음), 확장된 선택을
   * `setSelectedRowIds`로 그리드에 직접 되돌려 줘야 화면에도 반영된다.
   */
  const handleSelectionChange = useCallback((nextIds: (string | number)[]) => {
    const prev = prevSelectedRef.current;
    const nextSet = new Set(nextIds);
    const newlyChecked = nextIds.filter((id) => !prev.has(id));
    newlyChecked.forEach((id) => {
      const row = packagingRows.find((item) => item.rowId === id);
      if (!row) return;
      packagingRows
        .filter((item) => item.groupCode === row.groupCode)
        .forEach((item) => nextSet.add(item.rowId));
    });
    prevSelectedRef.current = nextSet;
    setSelectedIds(Array.from(nextSet));
    if (nextSet.size !== nextIds.length) {
      packagingGridRef.current?.setSelectedRowIds(Array.from(nextSet));
    }
  }, [packagingRows]);

  const addDirectRow = useCallback(() => {
    const candidate = EXTRA_CANDIDATES[extraRowSeq % EXTRA_CANDIDATES.length];
    extraRowSeq += 1;
    setPackagingRows((rows) => [...rows, { ...candidate, rowId: `pk-extra-${Date.now()}-${extraRowSeq}` }]);
  }, []);

  const removeSelectedRows = useCallback(() => {
    const selected = new Set(selectedIds);
    setPackagingRows((rows) => rows.filter((row) => !selected.has(row.rowId)));
    prevSelectedRef.current = new Set();
    setSelectedIds([]);
    packagingGridRef.current?.clearSelection();
  }, [selectedIds]);

  /** 체크된 행을 품군 단위로 묶어 공정계획 스냅샷을 (다시) 만든다. 이후 포장계획 체크를 바꿔도 이 스냅샷은 그대로 남는다. */
  const generateProcessPlan = useCallback(() => {
    const selected = new Set(selectedIds);
    const selectedRows = packagingRows.filter((row) => selected.has(row.rowId));
    if (selectedRows.length === 0) return;
    const byGroup = new Map<string, PackagingRow[]>();
    selectedRows.forEach((row) => {
      const list = byGroup.get(row.groupCode) ?? [];
      list.push(row);
      byGroup.set(row.groupCode, list);
    });
    const nextProcessRows: ProcessPlanRow[] = Array.from(byGroup.entries()).map(([groupCode, rows]) => {
      const plateCount = Math.ceil(rows.reduce((sum, row) => sum + row.qty / row.plateQty, 0));
      return {
        rowId: `pp-${groupCode}`,
        groupCode,
        groupName: rows[0].groupName,
        productCount: rows.length,
        totalQty: rows.reduce((sum, row) => sum + row.qty, 0),
        plateCount,
        remark: '',
      };
    });
    setProcessPlanRows(nextProcessRows);
    setBomRows(buildMockBom(nextProcessRows.map((row) => ({ groupCode: row.groupCode, plateCount: row.plateCount })), packagingRows));
    setGeneratedAt(new Date().toISOString().slice(0, 16).replace('T', ' '));
  }, [packagingRows, selectedIds]);

  /** 공정계획 판수를 직접 고치면(스냅샷 독립 수정) 소요량(BOM)도 그 값 기준으로 다시 계산한다. */
  const updateProcessPlateCount = useCallback((rowId: string, plateCount: number) => {
    setProcessPlanRows((rows) => {
      const next = rows.map((row) => (row.rowId === rowId ? { ...row, plateCount } : row));
      setBomRows(buildMockBom(next.map((row) => ({ groupCode: row.groupCode, plateCount: row.plateCount })), packagingRows));
      return next;
    });
  }, [packagingRows]);

  return {
    productionDt,
    setProductionDt,
    materialSearchTerm,
    setMaterialSearchTerm,
    packagingRows,
    filteredPackagingRows,
    selectedIds,
    packagingGridRef,
    handleSelectionChange,
    addDirectRow,
    removeSelectedRows,
    processPlanRows,
    bomRows,
    generatedAt,
    generateProcessPlan,
    updateProcessPlateCount,
  };
}

export type ProductionOrderMockup = ReturnType<typeof useProductionOrderMockup>;
