import { useCallback, useEffect, useRef, useState } from 'react';
import type { F1GridChanges } from '../../../../../shared/components/f1-grid';
import {
  buildLocationMaterialSavePayload,
  hasGridChanges,
} from '../data/locationMaterialGridData';
import { fetchLocationMaterials, saveLocationMaterials } from '../services/location.service';
import type { LocationMaterialRow } from '../types/location.types';

type Options = {
  /** 조회 실패 문구를 화면 상단 메시지 영역에 표시한다. */
  onError: (message: string) => void;
};

/** 지정 품목 저장 결과. 실패하면 화면이 메시지 영역에 보여 줄 사유를 담는다. */
export type LocationMaterialSaveOutcome = { ok: true } | { ok: false; message: string };

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

/**
 * 선택한 Location의 지정 품목 조회·저장. 저장된 Location(숫자 ID)일 때만 조회하며,
 * 저장 후에는 서버 결과로 다시 채우고 그리드를 새로 만들어 변경 상태를 초기화한다.
 * 저장 안내·오류 표시는 화면이 Location 저장과 묶어 처리한다.
 */
export function useLocationMaterials(locationId: number | null, { onError }: Options) {
  const [rows, setRows] = useState<LocationMaterialRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [gridKey, setGridKey] = useState(0);
  const savingRef = useRef(false);
  const loadVersion = useRef(0);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  // 렌더 중 상태 정리 패턴: Location이 바뀌면 이전 목록과 저장하지 않은 변경을 바로 비우고 로딩으로 둔다.
  const [loadedFor, setLoadedFor] = useState<number | null | undefined>(undefined);
  if (loadedFor !== locationId) {
    setLoadedFor(locationId);
    setRows([]);
    setHasChanges(false);
    setGridKey((key) => key + 1);
    setLoading(locationId != null);
  }

  useEffect(() => {
    if (locationId == null) return undefined;
    const version = ++loadVersion.current;
    fetchLocationMaterials(locationId)
      .then((next) => {
        if (version !== loadVersion.current) return;
        setRows(next);
        setGridKey((key) => key + 1);
      })
      .catch((cause: unknown) => {
        if (version !== loadVersion.current) return;
        setRows([]);
        onErrorRef.current(messageOf(cause, '지정 품목을 불러오지 못했습니다.'));
      })
      .finally(() => {
        if (version === loadVersion.current) setLoading(false);
      });
    return () => { loadVersion.current += 1; };
  }, [locationId]);

  const handleChangesChange = useCallback((changes: F1GridChanges<LocationMaterialRow>) => {
    setHasChanges(hasGridChanges(changes));
  }, []);

  const save = useCallback(async (changes: F1GridChanges<LocationMaterialRow>): Promise<LocationMaterialSaveOutcome> => {
    if (savingRef.current) return { ok: false, message: '지정 품목을 저장하는 중입니다.' };
    if (locationId == null) return { ok: false, message: '지정 품목을 저장할 Location을 선택해 주세요.' };
    if (!hasGridChanges(changes)) return { ok: true };
    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await saveLocationMaterials(locationId, buildLocationMaterialSavePayload(changes));
      loadVersion.current += 1;
      setRows(saved);
      setHasChanges(false);
      setGridKey((key) => key + 1);
      return { ok: true };
    } catch (cause) {
      return { ok: false, message: messageOf(cause, '지정 품목을 저장하지 못했습니다.') };
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [locationId]);

  const discard = useCallback(() => {
    setHasChanges(false);
    setGridKey((key) => key + 1);
  }, []);

  return { rows, loading, saving, hasChanges, gridKey, handleChangesChange, save, discard };
}
