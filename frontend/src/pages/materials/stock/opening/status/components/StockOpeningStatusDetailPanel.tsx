import MoreVertIcon from '@mui/icons-material/MoreVert';
import {
  Alert, Box, Chip, Divider, IconButton, Menu, MenuItem, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Typography,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { OwnerCommentsSection } from '../../../../../../shared/components/feed/OwnerCommentsSection';
import { useReloadKey } from '../../../../../../shared/comments/useReloadKey';
import { ChangeHistoryPanel } from '../../../../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../../../../shared/components/CommonDialog';
import { PostDetailPanel } from '../../../../../../shared/components/feed/PostDetailPanel';
import { formatLocationLabel } from '../../../../../../shared/components/location-picker';
import { PageAreaOverlay } from '../../../../../../shared/components/view-mode/PageAreaOverlay';
import type { StockOpeningItem } from '../../create/types/stockOpening.types';
import { stockOpeningStatusLabel } from '../services/stockOpeningStatus.service';

type Props = {
  item: StockOpeningItem | null;
  loading: boolean;
  error: string;
  canEdit: boolean;
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
};

function formatNumber(value: number | string | null | undefined) {
  return value == null ? '-' : Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 6 });
}

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

function ActionsMenu({
  canEdit, onView, onEdit, onHistory,
}: {
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
  onHistory: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton aria-label="기초재고 더보기" size="small" onClick={(event) => setAnchor(event.currentTarget)}>
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => { setAnchor(null); onView(); }}>자세히보기</MenuItem>
        {canEdit ? <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem> : null}
        <MenuItem onClick={() => { setAnchor(null); onHistory(); }}>이력보기</MenuItem>
      </Menu>
    </>
  );
}

export function StockOpeningStatusDetailPanel({ item, loading, error, canEdit, onClose, onView, onEdit }: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const commentsReloadKey = useReloadKey(item, item?.stockOpeningId);
  const status = item?.useAt === 'N' ? 'CANCELED' : 'ACTIVE';
  const details = item?.details ?? [];
  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel
        title="기초재고 상세"
        subtitle={item ? `문서번호: ${item.openingNo}` : undefined}
        onClose={onClose}
        isLoading={loading && item === null}
        loadingLabel="기초재고 상세를 불러오는 중입니다."
      >
        {error ? <Alert severity="error">{error}</Alert> : null}
        {item ? (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">
                등록자 {item.createdByName ?? '-'} · 등록 {item.createdAt ?? '-'}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip
                  size="small"
                  color={status === 'CANCELED' ? 'default' : 'primary'}
                  label={stockOpeningStatusLabel(status)}
                />
                <Divider orientation="vertical" flexItem />
                <ActionsMenu canEdit={canEdit} onView={onView} onEdit={onEdit} onHistory={() => setHistoryOpen(true)} />
              </Stack>
            </Stack>
            <Box
              aria-label="기초재고 요약"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
                gap: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: 2,
                bgcolor: 'action.hover',
              }}
            >
              <InfoItem label="기준일">{item.openingDt || '-'}</InfoItem>
              <InfoItem label="품목 수">{`${details.length}건`}</InfoItem>
              <InfoItem label="비고">{item.remark || '-'}</InfoItem>
            </Box>
            <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
              <Table size="small" aria-label="기초재고 품목 목록" sx={{ minWidth: 720, '& .MuiTableCell-head': { whiteSpace: 'nowrap' } }}>
                <TableHead>
                  <TableRow>
                    <TableCell align="center">순번</TableCell>
                    <TableCell>창고</TableCell>
                    <TableCell>Location</TableCell>
                    <TableCell>품목코드</TableCell>
                    <TableCell>품목명</TableCell>
                    <TableCell>LOT번호</TableCell>
                    <TableCell align="center">제조일</TableCell>
                    <TableCell align="center">소비기한</TableCell>
                    <TableCell align="right">수량</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {details.map((detail) => (
                    <TableRow key={detail.stockOpeningDetailId}>
                      <TableCell align="center">{detail.lineNo}</TableCell>
                      <TableCell>{detail.warehouseName ?? '-'}</TableCell>
                      <TableCell>{formatLocationLabel(detail.locationCode, detail.locationName)}</TableCell>
                      <TableCell>{detail.materialCode ?? '-'}</TableCell>
                      <TableCell>{detail.materialName ?? '-'}</TableCell>
                      <TableCell>{detail.lotNo ?? '-'}</TableCell>
                      <TableCell align="center">{detail.manufactureDt ?? '-'}</TableCell>
                      <TableCell align="center">{detail.expireDt ?? '-'}</TableCell>
                      <TableCell align="right">{formatNumber(detail.openingQty)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <OwnerCommentsSection ownerType="STOCK_OPENING" ownerId={item.stockOpeningId} reloadKey={commentsReloadKey} />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <CommonDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          title="변경 이력"
          description={`문서번호: ${item.openingNo}`}
          size="lg"
          fullScreenOnMobile
        >
          <ChangeHistoryPanel docType="STOCK_OPENING" docId={item.stockOpeningId} />
        </CommonDialog>
      ) : null}
    </PageAreaOverlay>
  );
}
