import type { ReactNode } from 'react';
import { Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { ProfileAvatar } from '../../../../shared/components/ProfileAvatar';
import type { SalesCalendarAuthor, SalesCalendarEvent } from '../types/salesCalendar.types';

const SHIPMENT_LABEL: Record<string, string> = { PLANNED: '계획', PARTIAL: '부분출하', DONE: '출하완료' };

/**
 * 상세 패널 머리글(수주상세와 같은 배치): 왼쪽에 원본 문서 작성자·등록일시, 오른쪽 위에 상태 배지와 더보기 메뉴.
 * 상태는 서버가 판정한 값을 그대로 표시한다.
 */
export function SalesCalendarDetailHeader({ selected, author, actions }: {
  selected: SalesCalendarEvent;
  author: SalesCalendarAuthor | null;
  actions?: ReactNode;
}) {
  const name = author?.createdByName || author?.createdBy || '-';
  const isPlan = selected.kind === 'PLAN';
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
        {isPlan ? <Chip size="small" label={SHIPMENT_LABEL[selected.shipmentStatus] ?? selected.shipmentStatus} /> : <Chip size="small" color="warning" label="계획 미등록" />}
        {selected.late ? <Chip size="small" color="error" label="지연" /> : null}
        {!selected.late && selected.orderLate ? <Chip size="small" color="error" label="납기 지연" /> : null}
      </Stack>
      {actions ? <><Divider orientation="vertical" flexItem />{actions}</> : null}
    </Stack>
  </Stack>;
}
