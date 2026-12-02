import { useCallback, useEffect, useState } from 'react';
import { toPanelLoadError, type PanelLoadError } from '../../../../../shared/hooks/useInitialLoadState';
import { getSalesOrder } from '../../create/services/salesOrder.service';
import type { SalesOrderItem } from '../../create/types/salesOrder.types';
import type { SalesOrderPageMode } from '../../create/SalesOrderCreatePage';

export type SalesOrderEditorMode = Extract<SalesOrderPageMode, 'edit' | 'view'>;

export function useSalesOrderStatusDetail() {
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [order, setOrder] = useState<SalesOrderItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<PanelLoadError | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [editorMode, setEditorMode] = useState<SalesOrderEditorMode | null>(null);
  const [previousRequest, setPreviousRequest] = useState({ id: selectedOrderId, token: refreshToken });

  if (previousRequest.id !== selectedOrderId || previousRequest.token !== refreshToken) {
    setPreviousRequest({ id: selectedOrderId, token: refreshToken });
    if (selectedOrderId !== null) {
      setLoading(true);
      setLoadError(null);
    }
  }

  useEffect(() => {
    if (selectedOrderId === null) return;
    let active = true;
    getSalesOrder(selectedOrderId)
      .then((loaded) => {
        if (active) setOrder(loaded);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setOrder(null);
        setLoadError(toPanelLoadError(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshToken, selectedOrderId]);

  const openDetail = useCallback((salesOrderId: number) => {
    setOrder((current) => (current?.salesOrderId === salesOrderId ? current : null));
    setSelectedOrderId(salesOrderId);
  }, []);

  const closeDetail = useCallback(() => {
    setSelectedOrderId(null);
    setOrder(null);
    setLoadError(null);
    setEditorMode(null);
  }, []);

  const refreshDetail = useCallback(() => {
    setRefreshToken((token) => token + 1);
  }, []);

  const openEditor = useCallback((mode: SalesOrderEditorMode) => {
    setEditorMode(mode);
  }, []);

  const closeEditor = useCallback(() => {
    setEditorMode(null);
  }, []);

  return {
    selectedOrderId,
    order,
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
