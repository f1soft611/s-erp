import type { ReactNode } from 'react';
import { Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { ProfileAvatar } from '../../../../shared/components/ProfileAvatar';
import type { PurchaseCalendarAuthor, PurchaseCalendarEvent } from '../types/purchaseCalendar.types';

/** 상세 패널 머리글: 왼쪽에 발주 헤더 작성자·등록일시, 오른쪽에 상태 배지와 더보기 메뉴. */
export function PurchaseCalendarDetailHeader({ selected, author, actions }: {
  selected: PurchaseCalendarEvent;
  author: PurchaseCalendarAuthor | null;
  actions?: ReactNode;
}) {
  const name = author?.createdByName || author?.createdBy || '-';
  const fullyDone = selected.receiptStatus === 'DONE' && selected.closingStatus === 'DONE';
  return <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1, minWidth: 0 }}>
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0, flex: '1 1 220px' }}>
      <ProfileAvatar name={name} imageUrl={author?.createdByProfileImage} fallback={name.slice(0, 1)} sx={{ width: 40, height: 40, flexShrink: 0 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{name}</Typography>
        <Typography variant="caption" color="text.secondary">{`작성자 · 등록 ${author?.createdAt ?? '-'}`}</Typography>
      </Box>
    </Stack>
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Stack direction="row" spacing={0.5} data-testid="detail-status-badges" sx={{ alignItems: 'center' }}>
        {fullyDone ? <Chip size="small" color="success" label="완료" /> : <Chip size="small" label="진행 중" />}
        {selected.late ? <Chip size="small" color="error" label="지연" /> : null}
      </Stack>
      {actions ? <><Divider orientation="vertical" flexItem />{actions}</> : null}
    </Stack>
  </Stack>;
}
