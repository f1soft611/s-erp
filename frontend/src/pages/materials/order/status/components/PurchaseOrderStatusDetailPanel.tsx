import MoreVertIcon from '@mui/icons-material/MoreVert';
import {
  Alert,
  Box,
  Chip,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { ChangeHistoryDialog } from '../../../../../shared/components/change-history/ChangeHistoryDialog';
import { OwnerCommentsSection } from '../../../../../shared/components/feed/OwnerCommentsSection';
import { useReloadKey } from '../../../../../shared/comments/useReloadKey';
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { ProfileAvatar } from '../../../../../shared/components/ProfileAvatar';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import { renderGroupwareLinkPreview } from '../../../../groupware/shared/components/renderGroupwareLinkPreview';
import type { PurchaseOrderDetailItem, PurchaseOrderItem } from '../../create/types/purchaseOrder.types';
import { purchaseOrderStatusLabel } from '../services/purchaseOrderStatus.service';

type Props = {
  item: PurchaseOrderItem | null;
  loading: boolean;
  error: string;
  canEdit: boolean;
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
  onReceiptClose: () => void;
  /** 출력은 취소되지 않은 발주에서만 보인다. */
  canPrint: boolean;
  onPrint: () => void;
  onShare: () => void;
};

const TAX_LABELS: Record<string, string> = { TAXABLE: '과세', ZERO_RATED: '영세', EXEMPT: '면세' };

type ProgressStep = 'NONE' | 'PARTIAL' | 'DONE' | 'CLOSED';

const PROGRESS_LABELS: Record<ProgressStep, string> = {
  NONE: '미입고',
  PARTIAL: '부분입고',
  DONE: '입고완료',
  CLOSED: '마감',
};

const PROGRESS_COLORS: Record<ProgressStep, 'default' | 'warning' | 'success' | 'info'> = {
  NONE: 'default',
  PARTIAL: 'warning',
  DONE: 'success',
  CLOSED: 'info',
};

/**
 * 품목 행의 입고 진행 단계. 입고대기마감이 걸리면 입고량과 무관하게 "마감"으로 본다
 * (입고대기마감은 더 이상 입고를 받지 않기로 확정한 상태라 입고완료 여부와 별개 개념).
 */
function progressStepOf(detail: PurchaseOrderDetailItem): ProgressStep {
  if (detail.receiptCloseAt === 'Y') return 'CLOSED';
  const arrived = detail.arrivedQty ?? 0;
  if (arrived <= 0) return 'NONE';
  return arrived >= detail.orderQty ? 'DONE' : 'PARTIAL';
}

function formatNumber(value: number | null | undefined) {
  return value == null ? '-' : Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
}

function InfoItem({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <Box sx={{ minWidth: 0, gridColumn: wide ? '1 / -1' : undefined }}>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

function InfoGroup({ title, children }: { title: string; children: ReactNode }) {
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
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        {children}
      </Box>
    </Box>
  );
}

function ActionsMenu({ canEdit, onView, onEdit, onReceiptClose, canPrint, onPrint, onHistory, onShare }: {
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
  onReceiptClose: () => void;
  canPrint: boolean;
  onPrint: () => void;
  onHistory: () => void;
  onShare: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton aria-label="발주 더보기" size="small" onClick={(event) => setAnchor(event.currentTarget)}>
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => { setAnchor(null); onView(); }}>자세히보기</MenuItem>
        {canEdit ? <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem> : null}
        {canEdit ? <MenuItem onClick={() => { setAnchor(null); onReceiptClose(); }}>입고대기마감</MenuItem> : null}
        {canPrint ? <MenuItem onClick={() => { setAnchor(null); onPrint(); }}>출력</MenuItem> : null}
        <MenuItem onClick={() => { setAnchor(null); onHistory(); }}>이력보기</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); onShare(); }}>링크 복사</MenuItem>
      </Menu>
    </>
  );
}

export function PurchaseOrderStatusDetailPanel({
  item, loading, error, canEdit, onClose, onView, onEdit, onReceiptClose, canPrint, onPrint, onShare,
}: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const commentsReloadKey = useReloadKey(item, item?.purchaseOrderId);
  const status = item?.useAt === 'N' ? 'CANCELED' : 'ACTIVE';
  const details = item?.details ?? [];
  const writerName = item?.createdByName || item?.createdBy || '-';
  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel bordered
        title="발주 상세"
        subtitle={item ? `발주번호: ${item.orderNo}` : undefined}
        onClose={onClose}
        isLoading={loading && item === null}
        loadingLabel="발주 상세를 불러오는 중입니다."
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
                    작성자 · 등록 {item.createdAt ?? '-'}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip size="small" color={status === 'CANCELED' ? 'default' : 'primary'} label={purchaseOrderStatusLabel(status)} />
                <Divider orientation="vertical" flexItem />
                <ActionsMenu
                  canEdit={canEdit}
                  onView={onView}
                  onEdit={onEdit}
                  onReceiptClose={onReceiptClose}
                  canPrint={canPrint}
                  onPrint={onPrint}
                  onHistory={() => setHistoryOpen(true)}
                  onShare={onShare}
                />
              </Stack>
            </Stack>

            <Box
              aria-label="발주 요약"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
                alignItems: 'center',
                gap: { xs: 1.5, sm: 2 },
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: { xs: 2, sm: 2.5 },
                bgcolor: 'action.hover',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" component="div">구매처</Typography>
                <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {item.supplierName || '-'}
                </Typography>
                <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                  <InfoItem label="발주일">{item.orderDt || '-'}</InfoItem>
                  <InfoItem label="발주자">{item.ordererName || '-'}</InfoItem>
                </Stack>
              </Box>
              <Box sx={{ minWidth: { sm: 150 }, textAlign: { sm: 'right' } }}>
                <Typography variant="caption" color="text.secondary" component="div">합계액</Typography>
                <Typography variant="h5" component="div" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                  {formatNumber(item.totalAmt)}
                </Typography>
              </Box>
            </Box>

            <Box
              aria-label="발주 기본정보"
              sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}
            >
              <InfoGroup title="발주 정보">
                <InfoItem label="부가세">
                  {`${TAX_LABELS[item.taxType ?? ''] ?? '-'}${item.taxType === 'TAXABLE' ? (item.vatIncludedAt === 'Y' ? ' · 포함' : ' · 미포함') : ''}`}
                </InfoItem>
                <InfoItem label="통화">{item.currencyCode || '-'}</InfoItem>
                <InfoItem label="공급가액">{formatNumber(item.supplyAmt)}</InfoItem>
                <InfoItem label="부가세액">{formatNumber(item.vatAmt)}</InfoItem>
              </InfoGroup>
              <InfoGroup title="비고">
                <InfoItem label="비고" wide>{item.remark || '-'}</InfoItem>
              </InfoGroup>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>발주 품목</Typography>
                <Chip size="small" variant="outlined" label={`${details.length}건`} />
              </Stack>
              <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
                <Table
                  size="small"
                  aria-label="발주 상세 목록"
                  sx={{
                    minWidth: 560,
                    '& .MuiTableCell-head': {
                      bgcolor: 'action.hover',
                      color: 'text.secondary',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    },
                    '& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root': {
                      borderBottom: 0,
                    },
                  }}
                >
                  <TableHead>
                    <TableRow>
                      <TableCell align="center">순번</TableCell>
                      <TableCell>품목코드</TableCell>
                      <TableCell>품목명</TableCell>
                      <TableCell align="right">발주수량</TableCell>
                      <TableCell align="right">발주단가</TableCell>
                      <TableCell align="right">합계</TableCell>
                      <TableCell align="center">납기일</TableCell>
                      <TableCell align="center">진행상태</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {details.length ? (
                      details.map((detail) => {
                        const step = progressStepOf(detail);
                        return (
                          <TableRow
                            key={detail.purchaseOrderDetailId}
                            sx={{ '&:nth-of-type(even)': { bgcolor: 'action.hover' } }}
                          >
                            <TableCell align="center">{detail.lineNo}</TableCell>
                            <TableCell>
                              <Typography variant="caption" color="text.secondary">
                                {detail.materialCode ?? '-'}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ minWidth: 120 }}>
                              <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                                {detail.materialName ?? '-'}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">{formatNumber(detail.orderQty)}</TableCell>
                            <TableCell align="right">{formatNumber(detail.unitPrice)}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>
                              {formatNumber(detail.totalAmt)}
                            </TableCell>
                            <TableCell align="center">{detail.deliveryDt || '-'}</TableCell>
                            <TableCell align="center">
                              <Chip size="small" color={PROGRESS_COLORS[step]} label={PROGRESS_LABELS[step]} />
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          등록된 발주 품목이 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
            <OwnerCommentsSection
              ownerType="PURCHASE_ORDER"
              ownerId={item.purchaseOrderId}
              renderContentPreview={renderGroupwareLinkPreview}
              reloadKey={commentsReloadKey}
            />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <ChangeHistoryDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          docType="PURCHASE_ORDER"
          docId={item.purchaseOrderId}
          description={`발주번호: ${item.orderNo}`}
        />
      ) : null}
    </PageAreaOverlay>
  );
}
