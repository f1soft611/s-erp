import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { F1GridOption } from '../../../../shared/components/f1-grid';
import type { MaterialPickerOption } from '../../../../shared/components/material-picker';
import { useCommonConfirmDialog } from '../../../../shared/hooks/useCommonConfirmDialog';
import { useNotification } from '../../../../shared/context/notification';
import {
  fetchCommonCodeGroups,
  fetchCommonCodeItems,
} from '../../master/common-code/services/commonCodeManagement.service';
import type { WorkStandardReviseValues } from '../components/WorkStandardReviseDialog';
import { BOM_TYPE_GROUP_CODE, createEmptyWorkStandardHeader, NEW_CHANGE_TYPE_CODE } from '../data/workStandard.data';
import {
  deleteWorkStandard,
  findLatestWorkStandardByMaterial,
  getWorkStandard,
  getWorkStandardGroupSource,
  getWorkStandardMaterialInfo,
  reviseWorkStandard,
  saveWorkStandard,
} from '../services/workStandard.service';
import {
  classifyItem,
  hasVersionGatedChanges,
  hasNewerGroupRevision,
  mergeProcessRows,
  pickSelfProcessRows,
  validateRevision,
  validateWorkStandard,
} from '../services/workStandardRules';
import type {
  WorkStandardEditorMode,
  WorkStandardFormulaRow,
  WorkStandardGroupSource,
  WorkStandardHeader,
  WorkStandardItem,
  WorkStandardItemKind,
  WorkStandardProcessRow,
  WorkStandardSetProductRow,
  WorkStandardSubMaterialRow,
} from '../types/workStandard.types';

type Options = {
  mode: WorkStandardEditorMode;
  workStandardId?: number | null;
  /** 복사 시작: 지정한 작업표준서 내용을 가져와 새로 등록한다(create 모드). */
  copyFromId?: number | null;
  onSaved?: (item: WorkStandardItem) => void;
  /** 버전 갱신으로 새 Revision이 만들어진 뒤 호출한다. */
  onRevised?: (item: WorkStandardItem) => void;
  onDeleted?: () => void;
};

type RowGroup = {
  process: WorkStandardProcessRow[];
  formula: WorkStandardFormulaRow[];
  sub: WorkStandardSubMaterialRow[];
  set: WorkStandardSetProductRow[];
};

const EMPTY_ROWS: RowGroup = { process: [], formula: [], sub: [], set: [] };

function today(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function createNewWorkStandardHeader(): WorkStandardHeader {
  return { ...createEmptyWorkStandardHeader(), applyStartDt: today(), establishedDt: today() };
}

function toHeader(item: WorkStandardItem): WorkStandardHeader {
  const header = createEmptyWorkStandardHeader();
  (Object.keys(header) as (keyof WorkStandardHeader)[]).forEach((key) => {
    (header as Record<string, unknown>)[key] = item[key];
  });
  if (item.changeTypeCodes) header.changeTypeCodes = [...item.changeTypeCodes];
  return header;
}

/**
 * 복사 시 그대로 가져오는 기본정보. 품목·Revision·작업표준서 번호·관리번호·제정/개정일자는 새로 정하고,
 * 변경구분은 신규 등록이므로 기본값(신규등록)을 쓴다.
 */
function copyableHeader(source: WorkStandardHeader): Partial<WorkStandardHeader> {
  return {
    applyStartDt: source.applyStartDt,
    applyEndDt: source.applyEndDt,
    productionManager: source.productionManager,
    productionManagerId: source.productionManagerId,
    researcher: source.researcher,
    researcherId: source.researcherId,
    salesManager: source.salesManager,
    salesManagerId: source.salesManagerId,
  };
}

export function useWorkStandardEditor({
  mode,
  workStandardId = null,
  copyFromId = null,
  onSaved,
  onRevised,
  onDeleted,
}: Options) {
  const { showSuccess } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();

  const initialHeaderValue = createNewWorkStandardHeader();
  const [header, setHeader] = useState<WorkStandardHeader>(initialHeaderValue);
  const [itemKind, setItemKind] = useState<WorkStandardItemKind | null>(null);
  const [groupSource, setGroupSource] = useState<WorkStandardGroupSource | null>(null);
  const [baseRows, setBaseRows] = useState<RowGroup>(EMPTY_ROWS);
  const [formulaRows, setFormulaRows] = useState<WorkStandardFormulaRow[]>([]);
  /** 부재료 소모공정 선택지의 출처. 공정절차 탭에 현재 입력된 공정 행. */
  const [processRows, setProcessRows] = useState<WorkStandardProcessRow[]>([]);
  const [counts, setCounts] = useState({ process: 0, formula: 0, sub: 0, set: 0 });
  const [loadKey, setLoadKey] = useState('new-0');
  const [loaded, setLoaded] = useState<WorkStandardItem | null>(null);
  const [loading, setLoading] = useState(mode !== 'create');
  const [loadError, setLoadError] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [commonCodeLoading, setCommonCodeLoading] = useState(true);
  const [changeTypeOptions, setChangeTypeOptions] = useState<F1GridOption[]>([]);
  const [bomTypeOptions, setBomTypeOptions] = useState<F1GridOption[]>([]);
  const [reviseOpen, setReviseOpen] = useState(false);
  const [revisePending, setRevisePending] = useState(false);
  const [reviseError, setReviseError] = useState('');
  const [error, setError] = useState('');
  const [validationMessages, setValidationMessages] = useState<string[]>([]);
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadedIsLatest, setLoadedIsLatest] = useState(true);
  /** 등록 화면에서 이미 등록된 품목을 골랐을 때 저장 시 수정할 작업표준서 id */
  const [editingId, setEditingId] = useState<number | null>(null);
  const [tabsDirty, setTabsDirty] = useState({ process: false, formula: false, sub: false, set: false });

  const currentRows = useRef<RowGroup>(EMPTY_ROWS);
  const initialHeader = useRef<string>(JSON.stringify(initialHeaderValue));
  const savingRef = useRef(false);
  /** 복사한 내용. 품목을 고르면 이 내용을 새 품목에 채운다. */
  const copyRef = useRef<{ header: WorkStandardHeader; rows: RowGroup } | null>(null);

  const headerDirty = useMemo(() => JSON.stringify(header) !== initialHeader.current, [header]);
  const dirty = headerDirty || Object.values(tabsDirty).some(Boolean);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const groups = await fetchCommonCodeGroups();
        const changeTypeGroup = groups.find((group) => group.groupCode === 'WORK_STANDARD_CHANGE_TYPE');
        if (!changeTypeGroup) {
          throw new Error('변경구분 공통코드를 찾을 수 없습니다.');
        }
        const bomTypeGroup = groups.find((group) => group.groupCode === BOM_TYPE_GROUP_CODE);
        if (!bomTypeGroup) {
          throw new Error('BOM 구분 공통코드를 찾을 수 없습니다.');
        }
        const changeTypes = await fetchCommonCodeItems(changeTypeGroup.id);
        const bomTypes = await fetchCommonCodeItems(bomTypeGroup.id);
        if (!active) return;
        setBomTypeOptions(
          bomTypes
            .filter((item) => item.useAt === 'Y')
            .map((item) => ({ value: item.itemCode, label: item.itemNm })),
        );
        setChangeTypeOptions(
          changeTypes
            .filter((item) => item.useAt === 'Y')
            .map((item) => ({ value: item.itemCode, label: item.itemNm })),
        );
      } catch (cause) {
        if (active) {
          setLookupError(cause instanceof Error ? cause.message : '공통코드를 불러오지 못했습니다.');
        }
      } finally {
        if (active) setCommonCodeLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  /** 그리드 재마운트 키를 매번 다르게 만드는 카운터(UI-010) */
  const applySeq = useRef(0);
  const applyContent = useCallback(
    (nextHeader: WorkStandardHeader, kind: WorkStandardItemKind | null, rows: RowGroup, key: string) => {
      initialHeader.current = JSON.stringify(nextHeader);
      currentRows.current = rows;
      setHeader(nextHeader);
      setItemKind(kind);
      setBaseRows(rows);
      setFormulaRows(rows.formula);
      setProcessRows(rows.process);
      setCounts({ process: rows.process.length, formula: rows.formula.length, sub: rows.sub.length, set: rows.set.length });
      setTabsDirty({ process: false, formula: false, sub: false, set: false });
      setLoadKey(key);
    },
    [],
  );

  const buildProcessRows = useCallback(
    (source: WorkStandardGroupSource | null, selfRows: WorkStandardProcessRow[]) =>
      source ? mergeProcessRows(source.processRows, selfRows) : selfRows.map((row) => ({ ...row, source: 'self' as const })),
    [],
  );

  const reset = useCallback(() => {
    copyRef.current = null;
    setEditingId(null);
    setLoaded(null);
    setGroupSource(null);
    setNotice('');
    setError('');
    setValidationMessages([]);
    applyContent(createNewWorkStandardHeader(), null, EMPTY_ROWS, `new-${Date.now()}`);
  }, [applyContent]);

  // 상세보기·수정: 저장된 작업표준서를 불러온다.
  useEffect(() => {
    if (mode === 'create' || workStandardId === null) return undefined;
    let active = true;
    setLoading(true);
    setLoadError('');
    (async () => {
      try {
        const item = await getWorkStandard(workStandardId);
        const source =
          item.itemKind === 'child' && item.groupMaterialId !== null
            ? await getWorkStandardGroupSource(item.groupMaterialId, item.groupRevision)
            : null;
        const latestOfItem = item.materialId !== null ? await findLatestWorkStandardByMaterial(item.materialId) : null;
        if (!active) return;
        setLoadedIsLatest(latestOfItem === null || latestOfItem.workStandardId === item.workStandardId);
        setLoaded(item);
        setGroupSource(source);
        applyContent(
          toHeader(item),
          item.itemKind,
          {
            process: buildProcessRows(source, item.processRows),
            formula: item.itemKind === 'child' ? (source?.formulaRows ?? []) : item.formulaRows,
            sub: item.subMaterialRows,
            set: item.setProductRows,
          },
          `item-${item.workStandardId}-a${++applySeq.current}`,
        );
      } catch (cause) {
        if (active) setLoadError(cause instanceof Error ? cause.message : '작업표준서를 불러오지 못했습니다.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyContent, buildProcessRows, mode, workStandardId]);

  const selectMaterial = useCallback(
    async (option: MaterialPickerOption) => {
      if (
        dirty &&
        header.materialId !== null &&
        header.materialId !== option.materialId &&
        !(await confirm({
          description: '품목을 바꾸면 입력한 작업표준서 내용이 초기화됩니다. 계속하시겠습니까?',
        }))
      ) {
        return;
      }
      setError('');
      setValidationMessages([]);
      try {
        const info = await getWorkStandardMaterialInfo(option.materialId);
        if (!info) throw new Error('품목 정보를 찾을 수 없습니다.');
        const parent = info.parentMaterialId === null
          ? null
          : await getWorkStandardMaterialInfo(info.parentMaterialId);
        const kind = classifyItem(info, new Map(parent ? [[parent.materialId, parent]] : []));
        const source =
          kind === 'child' && info.parentMaterialId !== null
            ? await getWorkStandardGroupSource(info.parentMaterialId, null)
            : null;
        const latest = await findLatestWorkStandardByMaterial(info.materialId);
        const base = createNewWorkStandardHeader();
        const common = {
          materialId: info.materialId,
          materialCode: info.materialCode,
          materialName: info.materialName,
          spec: info.spec,
          itemAccount: info.itemAccount,
          materialDivisionCode: info.materialDivisionCode ?? '',
        };
        if (latest && copyRef.current) {
          // 복사 대상은 작업표준서가 없는 품목이어야 한다. 복사 내용은 유지한다.
          setError('이미 작업표준서가 등록된 품목입니다. 복사할 대상은 작업표준서가 없는 품목을 선택해 주세요.');
          return;
        }
        if (latest) {
          // 이미 등록된 품목은 그 작업표준서를 불러와 수정한다. 새 Revision은 [버전 갱신]으로만 만든다.
          const pinned =
            kind === 'child' && latest.groupMaterialId !== null
              ? await getWorkStandardGroupSource(latest.groupMaterialId, latest.groupRevision)
              : null;
          setEditingId(latest.workStandardId);
          setNotice(
            `이미 등록된 작업표준서입니다(Rev ${latest.revision}). 저장하면 이 작업표준서가 수정됩니다. 새 Revision이 필요하면 [버전 갱신]을 사용하세요.`,
          );
          setLoaded(latest);
          setLoadedIsLatest(true);
          setGroupSource(pinned);
          applyContent(
            { ...toHeader(latest), itemAccount: info.itemAccount },
            kind,
            {
              process: buildProcessRows(pinned, latest.processRows),
              formula: kind === 'child' ? (pinned?.formulaRows ?? []) : latest.formulaRows,
              sub: latest.subMaterialRows,
              set: latest.setProductRows,
            },
            `item-${latest.workStandardId}-${Date.now()}`,
          );
        } else {
          const copied = copyRef.current;
          copyRef.current = null;
          setEditingId(null);
          setNotice(copied ? '복사한 내용으로 새 작업표준서를 등록합니다. 저장하면 선택한 품목의 작업표준서로 저장됩니다.' : '');
          setLoaded(null);
          setGroupSource(source);
          applyContent(
            { ...base, ...(copied ? copyableHeader(copied.header) : {}), ...common },
            kind,
            {
              process: buildProcessRows(source, copied?.rows.process ?? []),
              formula: kind === 'child' ? (source?.formulaRows ?? []) : (copied?.rows.formula ?? []),
              sub: copied?.rows.sub ?? [],
              set: copied?.rows.set ?? [],
            },
            `material-${info.materialId}-${Date.now()}`,
          );
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : '품목 정보를 불러오지 못했습니다.');
      }
    },
    [applyContent, buildProcessRows, confirm, dirty, header.materialId],
  );

  /** 저장·버전 갱신 응답을 현재 작업표준서로 반영하고 변경 상태를 초기화한다. */
  const applySaved = useCallback(
    (saved: WorkStandardItem) => {
      const savedRows: RowGroup = {
        process: buildProcessRows(groupSource, saved.processRows),
        formula: saved.itemKind === 'child' ? groupSource?.formulaRows ?? [] : saved.formulaRows,
        sub: saved.subMaterialRows,
        set: saved.setProductRows,
      };
      copyRef.current = null;
      setEditingId(saved.workStandardId);
      setLoaded(saved);
      setLoadedIsLatest(true);
      setNotice('');
      setValidationMessages([]);
      // 같은 작업표준서를 연속 저장해도 키가 달라야 그리드가 재마운트되어 내부 변경 상태가 초기화된다.
      applySeq.current += 1;
      applyContent(toHeader(saved), saved.itemKind, savedRows, `item-${saved.workStandardId}-a${applySeq.current}`);
    },
    [applyContent, buildProcessRows, groupSource],
  );

  /** 화면 입력값을 검증한다. 오류가 있으면 메시지를 표시하고 false를 돌려준다. */
  const validateCurrent = useCallback(() => {
    const messages = validateWorkStandard({
      header,
      kind: itemKind ?? 'single',
      processRows: currentRows.current.process,
      formulaRows: currentRows.current.formula,
    });
    setValidationMessages(messages);
    setValidationAttempt((attempt) => attempt + 1);
    return messages.length === 0;
  }, [header, itemKind]);

  /** [버전 갱신]: 현재 화면 내용을 검증한 뒤 변경구분·변경사유 입력 창을 연다. */
  const reviseCurrent = useCallback(() => {
    if (loaded === null || savingRef.current) return;
    if (!validateCurrent()) return;
    // 관리번호·적용시작일이 기준 버전과 같으면 서버에서 반드시 거절되므로 창을 열기 전에 알린다.
    const revisionMessages = validateRevision(header, loaded);
    if (revisionMessages.length > 0) {
      setValidationMessages(revisionMessages);
      return;
    }
    setError('');
    setReviseError('');
    setReviseOpen(true);
  }, [header, loaded, validateCurrent]);

  const closeRevise = useCallback(() => {
    if (savingRef.current) return;
    setReviseOpen(false);
    setReviseError('');
  }, []);

  /** 버전 갱신 확인: 현재 화면 내용(기본정보·전체 행)으로 새 Revision을 만든다. */
  const confirmRevise = useCallback(
    async ({ changeTypeCodes, changeReason }: WorkStandardReviseValues) => {
      if (loaded === null || savingRef.current) return;
      if (!loaded.updatedAt) {
        setReviseError('수정 기준 시각을 확인할 수 없습니다. 작업표준서를 다시 불러와 주세요.');
        return;
      }
      savingRef.current = true;
      setSaving(true);
      setRevisePending(true);
      setReviseError('');
      try {
        const revised = await reviseWorkStandard(loaded.workStandardId, {
          expectedUpdatedAt: loaded.updatedAt,
          header,
          itemKind,
          processRows: currentRows.current.process,
          formulaRows: currentRows.current.formula,
          subMaterialRows: currentRows.current.sub,
          setProductRows: currentRows.current.set,
          changeTypeCodes,
          changeReason,
        });
        showSuccess(`작업표준서 버전이 갱신되었습니다. 작업표준서 번호: ${revised.workStandardNo} (Rev ${revised.revision})`);
        setReviseOpen(false);
        applySaved(revised);
        onRevised?.(revised);
      } catch (cause) {
        setReviseError(cause instanceof Error ? cause.message : '작업표준서 버전을 갱신하지 못했습니다.');
      } finally {
        savingRef.current = false;
        setSaving(false);
        setRevisePending(false);
      }
    },
    [applySaved, header, itemKind, loaded, onRevised, showSuccess],
  );

  const startCopy = useCallback(
    (source: { header: WorkStandardHeader; rows: RowGroup }) => {
      copyRef.current = source;
      setEditingId(null);
      setLoaded(null);
      setGroupSource(null);
      setError('');
      setValidationMessages([]);
      setNotice('기본정보·공정절차·배합비·부재료·셋트제품을 복사했습니다. 복사할 대상 품목(작업표준서가 없는 품목)을 선택하고 저장해 주세요.');
      applyContent(
        {
          ...createEmptyWorkStandardHeader(),
          ...copyableHeader(source.header),
        },
        null,
        source.rows,
        `copy-${Date.now()}`,
      );
    },
    [applyContent],
  );

  /** 현재 화면 내용을 복사해 새 등록 상태로 전환한다(등록 화면 전용). */
  const copyCurrent = useCallback(() => {
    startCopy({
      header,
      rows: {
        ...currentRows.current,
        process: pickSelfProcessRows(currentRows.current.process).map((row) => ({ ...row })),
      },
    });
  }, [header, startCopy]);

  // 현황의 [복사]: 지정한 작업표준서 내용을 가져와 새로 등록한다.
  const copyApplied = useRef(false);
  useEffect(() => {
    if (mode !== 'create' || copyFromId === null || copyApplied.current) return;
    copyApplied.current = true;
    void (async () => {
      try {
        const item = await getWorkStandard(copyFromId);
        const source =
          item.itemKind === 'child' && item.groupMaterialId !== null
            ? await getWorkStandardGroupSource(item.groupMaterialId, item.groupRevision)
            : null;
        startCopy({
          header: toHeader(item),
          rows: {
            process: item.processRows.map((row) => ({ ...row })),
            formula: item.itemKind === 'child' ? (source?.formulaRows ?? []) : item.formulaRows,
            sub: item.subMaterialRows,
            set: item.setProductRows,
          },
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : '복사할 작업표준서를 불러오지 못했습니다.');
      }
    })();
  }, [copyFromId, mode, startCopy]);

  const changeHeader = useCallback((patch: Partial<WorkStandardHeader>) => {
    setHeader((current) => ({ ...current, ...patch }));
    setValidationMessages([]);
  }, []);

  const trackRows = useCallback(
    <K extends keyof RowGroup>(key: K) =>
      (rows: RowGroup[K], isDirty: boolean) => {
        currentRows.current = { ...currentRows.current, [key]: rows };
        setCounts((current) => (current[key] === rows.length ? current : { ...current, [key]: rows.length }));
        setTabsDirty((current) => (current[key] === isDirty ? current : { ...current, [key]: isDirty }));
      },
    [],
  );

  const trackProcessBase = useMemo(() => trackRows("process"), [trackRows]);
  const trackProcess = useCallback(
    (rows: WorkStandardProcessRow[], isDirty: boolean) => {
      trackProcessBase(rows, isDirty);
      setProcessRows(rows);
    },
    [trackProcessBase],
  );
  const trackFormulaBase = useMemo(() => trackRows("formula"), [trackRows]);
  const trackFormula = useCallback(
    (rows: WorkStandardFormulaRow[], isDirty: boolean) => {
      trackFormulaBase(rows, isDirty);
      setFormulaRows(rows);
    },
    [trackFormulaBase],
  );
  const trackSub = useMemo(() => trackRows("sub"), [trackRows]);
  const trackSet = useMemo(() => trackRows("set"), [trackRows]);

  const save = useCallback(async () => {
    if (savingRef.current) return;
    // 이미 등록된 작업표준서는 저장 시 그 건을 수정한다. 새 Revision은 [버전 갱신]으로만 만든다.
    // 버전 갱신 뒤에는 새 Revision(editingId)이 수정 대상이 된다.
    const updateId = mode === 'create' ? editingId : (editingId ?? workStandardId);
    const expectedUpdatedAt = updateId !== null ? loaded?.updatedAt : undefined;
    if (!validateCurrent()) return;
    if (
      updateId !== null
      && loaded !== null
      && hasVersionGatedChanges(loaded, {
        itemKind: itemKind ?? loaded.itemKind,
        processRows: currentRows.current.process,
        formulaRows: currentRows.current.formula,
      })
    ) {
      setError('공정절차 또는 배합비 변경은 버전 갱신으로 저장해 주세요.');
      return;
    }
    if (updateId !== null && !expectedUpdatedAt) {
      setError('수정 기준 시각을 확인할 수 없습니다. 작업표준서를 다시 불러와 주세요.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const saved = await saveWorkStandard({
        mode: updateId !== null ? 'edit' : 'create',
        workStandardId: updateId,
        ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
        header,
        itemKind,
        processRows: currentRows.current.process,
        formulaRows: currentRows.current.formula,
        subMaterialRows: currentRows.current.sub,
        setProductRows: currentRows.current.set,
      });
      showSuccess(`작업표준서가 저장되었습니다. 관리번호: ${saved.managementNo} (Rev ${saved.revision})`);
      applySaved(saved);
      onSaved?.(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '작업표준서를 저장하지 못했습니다.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [applySaved, editingId, header, itemKind, loaded, mode, onSaved, showSuccess, validateCurrent, workStandardId]);

  const remove = useCallback(async () => {
    if (workStandardId === null || loaded === null) return;
    if (
      !(await confirm({
        description: `관리번호 ${loaded.managementNo} (Rev ${loaded.revision}) 작업표준서를 삭제하시겠습니까? 삭제한 작업표준서는 되돌릴 수 없습니다.`,
        confirmLabel: '삭제',
      }))
    ) {
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      // 버전 갱신 뒤에는 화면에 불러온 새 Revision을 삭제한다.
      await deleteWorkStandard(loaded.workStandardId);
      showSuccess(`작업표준서가 삭제되었습니다. 관리번호: ${loaded.managementNo}`);
      onDeleted?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '작업표준서를 삭제하지 못했습니다.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [confirm, loaded, onDeleted, showSuccess, workStandardId]);

  const startNew = useCallback(async () => {
    if (savingRef.current) return;
    if (
      dirty &&
      !(await confirm({
        description: '저장되지 않은 작업표준서 내용이 있습니다. 초기화하면 입력 내용이 사라집니다. 계속하시겠습니까?',
      }))
    ) {
      return;
    }
    reset();
  }, [confirm, dirty, reset]);

  /** 현재 열린 작업표준서의 저장본을 서버에서 다시 불러온다. 입력 중인 내용은 버린다. */
  const reload = useCallback(async () => {
    if (savingRef.current || loaded === null) return;
    if (
      dirty &&
      !(await confirm({
        description: '저장되지 않은 작업표준서 내용이 있습니다. 다시 조회하면 입력 내용이 사라집니다. 계속하시겠습니까?',
      }))
    ) {
      return;
    }
    try {
      const fresh = await getWorkStandard(loaded.workStandardId);
      const latest = fresh.materialId !== null ? await findLatestWorkStandardByMaterial(fresh.materialId) : null;
      applySaved(fresh);
      setLoadedIsLatest(latest === null || latest.workStandardId === fresh.workStandardId);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '작업표준서를 다시 조회하지 못했습니다.');
    }
  }, [applySaved, confirm, dirty, loaded]);

  /** 버전 갱신에서 고를 수 있는 변경구분. 신규등록은 제외한다. */
  const reviseChangeTypeOptions = useMemo(
    () => changeTypeOptions.filter((option) => String(option.value) !== NEW_CHANGE_TYPE_CODE),
    [changeTypeOptions],
  );

  const groupNewer = hasNewerGroupRevision(
    loaded?.groupRevision ?? null,
    groupSource?.latestRevision ?? 0,
  );

  return {
    header,
    itemKind,
    groupSource,
    groupNewer,
    baseRows,
    formulaRows,
    processRows,
    counts,
    loadKey,
    loaded,
    loading,
    loadError,
    lookupError,
    commonCodeLoading,
    changeTypeOptions,
    bomTypeOptions,
    reviseChangeTypeOptions,
    reviseOpen,
    revisePending,
    reviseError,
    closeRevise,
    confirmRevise,
    error,
    clearError: () => setError(''),
    validationMessages,
    validationAttempt,
    notice,
    saving,
    dirty,
    selectMaterial,
    changeHeader,
    trackProcess,
    trackFormula,
    trackSub,
    trackSet,
    save,
    remove,
    startNew,
    reload,
    copyCurrent,
    reviseCurrent,
    loadedIsLatest,
    dialog,
  };
}
