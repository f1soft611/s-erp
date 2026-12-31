import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, ListItemButton, Typography } from '@mui/material';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import { fetchRelatedDocuments } from '../../../shared/services/unifiedSearchService';
import type { RelatedDocuments as Related, RelatedItem, SearchItem } from '../../../shared/types/unifiedSearch.types';

/** 상위·하위 연결이 있는 문서 종류(서버 RelatedDocLink). */
const LINKABLE_TYPES = new Set([
  'SALES_QUOTATION', 'SALES_ORDER', 'SALES_DELIVERY_PLAN', 'SALES_DELIVERY', 'SALES_STATEMENT',
  'PRODUCTION_PACKAGE', 'PRODUCTION_BATCH', 'PURCHASE_REQUEST', 'PURCHASE_CONFIRM', 'PURCHASE_ORDER',
  'PURCHASE_ARRIVAL', 'QUALITY_INSPECTION', 'PURCHASE_RECEIPT', 'PURCHASE_OUTBOUND_REQUEST', 'PURCHASE_OUTBOUND',
]);

export function hasRelatedDocuments(item: SearchItem): boolean {
  return item.type === 'DOCUMENT' && Boolean(item.target && LINKABLE_TYPES.has(item.target.docType));
}

type State = { loading: boolean; data?: Related; error?: string };

type Props = {
  item: SearchItem;
  onOpen: (item: SearchItem) => void;
  /** 펼친 상태를 화면 밖에 남겨 뒤로 가기 때 되살린다. */
  memory: Map<string, Related>;
  memoryKey: string;
};

export function RelatedDocuments({ item, onOpen, memory, memoryKey }: Props) {
  const [saved] = useState(() => memory.get(memoryKey));
  const [open, setOpen] = useState(Boolean(saved));
  const [state, setState] = useState<State | null>(() => (saved ? { loading: false, data: saved } : null));

  useEffect(() => {
    if (open && state?.data) memory.set(memoryKey, state.data);
    else if (!open) memory.delete(memoryKey);
  }, [open, state, memory, memoryKey]);

  // 되살린 목록은 먼저 보여 주고, 그사이 생긴 문서가 있을 수 있어 조용히 다시 조회한다.
  useEffect(() => {
    if (!saved || !item.target) return;
    let active = true;
    void fetchRelatedDocuments(item.target.docType, item.target.id).then(
      (data) => { if (active) setState({ loading: false, data }); },
      () => undefined,
    );
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const load = async () => {
    if (!item.target) return;
    setState({ loading: true });
    try {
      setState({ loading: false, data: await fetchRelatedDocuments(item.target.docType, item.target.id) });
    } catch (cause) {
      setState({ loading: false, error: cause instanceof Error ? cause.message : '연관 문서를 불러오지 못했습니다.' });
    }
  };
  const toggle = () => {
    setOpen((value) => !value);
    if (!open && !state?.data && !state?.loading) void load();
  };

  const section = (title: string, items: RelatedItem[]) => (items.length === 0 ? null : (
    <Box>
      <Typography variant="subtitle2" color="text.secondary" sx={{ py: 0.5 }}>{title}</Typography>
      {items.map(({ item: related, depth }) => (
        <ListItemButton
          key={`${related.target?.docType}-${related.id}`}
          onClick={() => onOpen(related)}
          // 좁은 화면에서 깊은 들여쓰기가 내용을 밀어내지 않도록 단계 폭을 줄이고 5단계에서 멈춘다.
          sx={{ gap: 1, alignItems: 'flex-start', minWidth: 0, pl: { xs: Math.min(depth, 5), sm: Math.min(depth, 5) * 2.5 } }}
        >
          <Chip label={related.docTypeLabel} size="small" sx={{ flexShrink: 0 }} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{related.title}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
              {related.description}
            </Typography>
          </Box>
        </ListItemButton>
      ))}
    </Box>
  ));

  return (
    <Box sx={{ px: { xs: 0.5, sm: 1.5 }, pb: 1, minWidth: 0 }}>
      <Button
        size="small"
        startIcon={<AccountTreeOutlined />}
        aria-expanded={open}
        aria-label={`${item.title} 연관 문서`}
        onClick={toggle}
      >
        연관 문서
      </Button>
      {open && state ? (
        <Box sx={{ minWidth: 0 }}>
          {state.loading ? (
            <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}>
              <CircularProgress size={18} />연관 문서를 조회 중입니다.
            </Box>
          ) : null}
          {state.error ? (
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void load()}>다시 시도</Button>}>
              {state.error}
            </Alert>
          ) : null}
          {state.data ? (
            state.data.upstream.length + state.data.downstream.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>연관 문서가 없습니다.</Typography>
            ) : (
              <>
                {section('상위 문서', state.data.upstream)}
                {section('하위 문서', state.data.downstream)}
                {state.data.truncated ? (
                  <Typography variant="caption" color="text.secondary">연관 문서가 많아 일부만 표시합니다.</Typography>
                ) : null}
              </>
            )
          ) : null}
        </Box>
      ) : null}
    </Box>
  );
}
