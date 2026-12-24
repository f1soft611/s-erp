import { useCallback, useEffect, useState } from 'react';
import { fetchWidgetSettings, saveWidgetSettings } from '../services/widgetSettings.service';
import type { SavedWidget } from '../data/widgetLayout';

export function useWidgetLayout() {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ saved: SavedWidget[]; error: boolean } | null>(null);

  useEffect(() => {
    const request = new AbortController();
    void fetchWidgetSettings(request.signal)
      .then((saved) => { if (!request.signal.aborted) setResult({ saved, error: false }); })
      // 조회에 실패하면 기본 배치(저장 값 없음)로 보여 주고 저장은 막는다.
      .catch(() => { if (!request.signal.aborted) setResult({ saved: [], error: true }); });
    return () => request.abort();
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const save = useCallback(async (widgets: SavedWidget[]) => {
    const saved = await saveWidgetSettings(widgets);
    setResult({ saved, error: false });
  }, []);

  return { saved: result?.saved ?? [], loading: result === null, error: result?.error ?? false, reload, save };
}
