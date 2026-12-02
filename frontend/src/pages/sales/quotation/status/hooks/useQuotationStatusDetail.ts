import { useCallback, useEffect, useState } from 'react';
import { toPanelLoadError, type PanelLoadError } from '../../../../../shared/hooks/useInitialLoadState';
import { getQuotation } from '../../create/services/quotation.service';
import type { QuotationItem } from '../../create/types/quotation.types';

export type QuotationEditorMode = 'edit' | 'view';

export function useQuotationStatusDetail() {
  const [selectedQuotationId, setSelectedQuotationId] = useState<number | null>(null);
  const [quotation, setQuotation] = useState<QuotationItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<PanelLoadError | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [editorMode, setEditorMode] = useState<QuotationEditorMode | null>(null);
  const [previousRequest, setPreviousRequest] = useState({ id: selectedQuotationId, token: refreshToken });

  if (previousRequest.id !== selectedQuotationId || previousRequest.token !== refreshToken) {
    setPreviousRequest({ id: selectedQuotationId, token: refreshToken });
    if (selectedQuotationId !== null) {
      setLoading(true);
      setLoadError(null);
    }
  }

  useEffect(() => {
    if (selectedQuotationId === null) return;
    let active = true;
    getQuotation(selectedQuotationId)
      .then((loaded) => { if (active) setQuotation(loaded); })
      .catch((cause: unknown) => {
        if (!active) return;
        setQuotation(null);
        setLoadError(toPanelLoadError(cause));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshToken, selectedQuotationId]);

  const openDetail = useCallback((quotationId: number) => {
    setQuotation((current) => current?.quotationId === quotationId ? current : null);
    setSelectedQuotationId(quotationId);
  }, []);
  const closeDetail = useCallback(() => {
    setSelectedQuotationId(null);
    setQuotation(null);
    setLoadError(null);
    setEditorMode(null);
  }, []);
  const refreshDetail = useCallback(() => setRefreshToken((token) => token + 1), []);
  const openEditor = useCallback((mode: QuotationEditorMode) => setEditorMode(mode), []);
  const closeEditor = useCallback(() => setEditorMode(null), []);

  return {
    selectedQuotationId,
    quotation,
    loading,
    loadError,
    editorMode,
    openDetail,
    closeDetail,
    refreshDetail,
    openEditor,
    closeEditor,
  };
}
