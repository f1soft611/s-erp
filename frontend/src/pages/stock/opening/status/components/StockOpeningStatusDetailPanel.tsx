import MoreVertIcon from '@mui/icons-material/MoreVert';
import {
  Button,
  Alert, Box, Chip, Divider, IconButton, Menu, MenuItem, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { OwnerCommentsSection } from '../../../../../shared/components/feed/OwnerCommentsSection';
import { FeedLinkPreviews } from '../../../../../shared/components/feed/FeedLinkPreviews';
import { useReloadKey } from '../../../../../shared/comments/useReloadKey';
import { ChangeHistoryPanel } from '../../../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { formatLocationLabel } from '../../../../../shared/components/location-picker';
import { ProfileAvatar } from '../../../../../shared/components/ProfileAvatar';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import { useCopyStockOpeningDocumentLink } from '../../../../../shared/hooks/useCopyStockOpeningDocumentLink';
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

function renderStockOpeningLinkPreview(html: string) {
  return <FeedLinkPreviews html={html} testId="owner-comment-link-previews" />;
}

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

function InfoGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Box
      role="group"
      aria-label={title}
      sx={{
        minWidth: 0,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        p: { xs: 1.5, sm: 2 },
        bgcolor: 'background.paper',
      }}
    >
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
        {title}
      </Typography>
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: 1.5,
      }}>
        {children}
      </Box>
    </Box>
  );
}

function ActionsMenu({
  canEdit, onView, onShare, onEdit, onHistory,
}: {
  canEdit: boolean;
  onView: () => void;
  onShare: () => void;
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
        <MenuItem onClick={() => { setAnchor(null); onShare(); }}>문서 공유하기</MenuItem>
        <Divider />
        {canEdit ? <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem> : null}
        <MenuItem onClick={() => { setAnchor(null); onHistory(); }}>이력보기</MenuItem>
      </Menu>
    </>
  );
}

export function StockOpeningStatusDetailPanel({ item, loading, error, canEdit, onClose, onView, onEdit }: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settledOwnerId, setSettledOwnerId] = useState<number | null>(null);
  const commentsReloadKey = useReloadKey(item, item?.stockOpeningId);
  const copyLink = useCopyStockOpeningDocumentLink();
  const status = item?.useAt === 'N' ? 'CANCELED' : 'ACTIVE';
  const details = item?.details ?? [];
  const handleShare = () => {
    if (item) void copyLink(item.stockOpeningId);
  };
  const writerName = item?.createdByName || '-';
  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel bordered
        title="기초재고 상세"
        subtitle={item ? `문서번호: ${item.openingNo}` : undefined}
        onClose={onClose}
        isLoading={(loading && item === null) || (item !== null && settledOwnerId !== item.stockOpeningId)}
        keepChildrenMountedWhileLoading
        loadingLabel="기초재고 상세를 불러오는 중입니다."
      >
        {error ? <Alert severity="error">{error}</Alert> : null}
        {item ? (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1, minWidth: 0 }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0, flex: '1 1 220px' }}>
                <ProfileAvatar
                  name={writerName}
                  imageUrl={item.createdByProfileImage}
                  fallback={writerName.slice(0, 1)}
                  sx={{ width: 40, height: 40, flexShrink: 0 }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                    {writerName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    등록자 · 등록 {item.createdAt ?? '-'}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip
                  size="small"
                  color={status === 'CANCELED' ? 'default' : 'primary'}
                  label={stockOpeningStatusLabel(status)}
                />
                <Divider orientation="vertical" flexItem />
                <ActionsMenu
                  canEdit={canEdit}
                  onView={onView}
                  onShare={handleShare}
                  onEdit={onEdit}
                  onHistory={() => setHistoryOpen(true)}
                />
              </Stack>
            </Stack>
            <Box
              aria-label="기초재고 요약"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) auto' },
                alignItems: 'center',
                gap: { xs: 1.5, sm: 2 },
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: { xs: 2, sm: 2.5 },
                bgcolor: 'action.hover',
              }}
            >
              <Typography variant="caption" color="text.secondary" component="div">
                기준일
              </Typography>
              <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                {item.openingDt || '-'}
              </Typography>
            </Box>
            <InfoGroup title="문서 정보">
              <InfoItem label="문서번호">{item.openingNo || '-'}</InfoItem>
              <InfoItem label="품목 수">{`${details.length}건`}</InfoItem>
              <InfoItem label="비고">{item.remark || '-'}</InfoItem>
            </InfoGroup>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>
                  기초재고 품목
                </Typography>
                <Chip size="small" variant="outlined" label={`${details.length}건`} />
              </Stack>
              <TableContainer
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  overflowX: 'hidden',
                }}
              >
                <Table
                  size="small"
                  aria-label="기초재고 품목 목록"
                  sx={{
                    width: '100%',
                    tableLayout: 'fixed',
                    '& .MuiTableCell-head': {
                      bgcolor: 'action.hover',
                      color: 'text.secondary',
                      fontWeight: 700,
                      whiteSpace: 'normal',
                      overflowWrap: 'anywhere',
                    },
                    '& .MuiTableCell-root': {
                      px: { xs: 0.5, sm: 1 },
                      overflowWrap: 'anywhere',
                    },
                    '& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root': {
                      borderBottom: 0,
                    },
                  }}
                >
                  <colgroup>
                    <col style={{ width: '6%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '13%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '10%' }} />
                    <col style={{ width: '11%' }} />
                    <col style={{ width: '13%' }} />
                  </colgroup>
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
                    {details.length ? (
                      details.map((detail) => (
                        <TableRow key={detail.stockOpeningDetailId} sx={{ '&:nth-of-type(even)': { bgcolor: 'action.hover' } }}>
                          <TableCell align="center">{detail.lineNo}</TableCell>
                          <TableCell>{detail.warehouseName || '-'}</TableCell>
                          <TableCell>{formatLocationLabel(detail.locationCode, detail.locationName)}</TableCell>
                          <TableCell>{detail.materialCode || '-'}</TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>{detail.materialName || '-'}</TableCell>
                          <TableCell>{detail.lotNo || '-'}</TableCell>
                          <TableCell align="center">{detail.manufactureDt || '-'}</TableCell>
                          <TableCell align="center">{detail.expireDt || '-'}</TableCell>
                          <TableCell align="right">{formatNumber(detail.openingQty)}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={9} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          등록된 기초재고 품목이 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
            <OwnerCommentsSection
              ownerType="STOCK_OPENING"
              ownerId={item.stockOpeningId}
              renderContentPreview={renderStockOpeningLinkPreview}
              onSettled={setSettledOwnerId}
              reloadKey={commentsReloadKey}
            />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <CommonDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          title="변경 이력"
          actions={<Button onClick={() => setHistoryOpen(false)}>닫기</Button>}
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
