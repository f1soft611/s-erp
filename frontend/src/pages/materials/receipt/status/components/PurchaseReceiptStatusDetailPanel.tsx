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
import type { PurchaseReceiptDetailItem, PurchaseReceiptItem } from '../../create/types/purchaseReceipt.types';
import { purchaseReceiptStatusLabel } from '../services/purchaseReceiptStatus.service';

type Props = {
  item: PurchaseReceiptItem | null;
  loading: boolean;
  error: string;
  canEdit: boolean;
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
  onShare: () => void;
};

const TAX_LABELS: Record<string, string> = { TAXABLE: '과세', ZERO_RATED: '영세', EXEMPT: '면세' };

/** `YYYYMM` → `YYYY-MM`. */
function formatMonth(month: string | null | undefined) {
  return month && /^\d{6}$/.test(month) ? `${month.slice(0, 4)}-${month.slice(4)}` : '';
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

function ActionsMenu({
  canEdit,
  onView,
  onEdit,
  onHistory,
  onShare,
}: {
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
  onHistory: () => void;
  onShare: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton aria-label="입고 더보기" size="small" onClick={(event) => setAnchor(event.currentTarget)}>
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => { setAnchor(null); onView(); }}>자세히보기</MenuItem>
        {canEdit ? <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem> : null}
        <MenuItem onClick={() => { setAnchor(null); onHistory(); }}>이력보기</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); onShare(); }}>링크 복사</MenuItem>
      </Menu>
    </>
  );
}

/** 품목 행의 매입마감 진행 상태. */
function closingStepOf(detail: PurchaseReceiptDetailItem): { label: string; color: 'default' | 'warning' } {
  return detail.closingMonth ? { label: '마감', color: 'warning' } : { label: '미마감', color: 'default' };
}

export function PurchaseReceiptStatusDetailPanel({
  item,
  loading,
  error,
  canEdit,
  onClose,
  onView,
  onEdit,
  onShare,
}: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const commentsReloadKey = useReloadKey(item, item?.purchaseReceiptId);
  const status = item?.useAt === 'N' ? 'CANCELED' : 'ACTIVE';
  const details = item?.details ?? [];
  const closedDetails = details.filter((detail) => detail.closingMonth);
  const closedMonths = Array.from(new Set(closedDetails.map((detail) => formatMonth(detail.closingMonth)))).sort();
  const writerName = item?.createdByName || item?.createdBy || '-';
  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel bordered
        title="입고 상세"
        subtitle={item ? `입고번호: ${item.receiptNo}` : undefined}
        onClose={onClose}
        isLoading={loading && item === null}
        loadingLabel="입고 상세를 불러오는 중입니다."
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
                <Chip size="small" color={status === 'CANCELED' ? 'default' : 'primary'} label={purchaseReceiptStatusLabel(status)} />
                {closedDetails.length > 0 ? <Chip size="small" color="warning" label="매입마감" /> : null}
                <Divider orientation="vertical" flexItem />
                <ActionsMenu canEdit={canEdit} onView={onView} onEdit={onEdit} onHistory={() => setHistoryOpen(true)} onShare={onShare} />
              </Stack>
            </Stack>
            {closedDetails.length > 0 ? (
              <Alert severity="warning">
                {`매입마감된 입고입니다(마감 ${closedDetails.length}건, 마감월 ${closedMonths.join(', ')}). 수정·취소하려면 매입마감처리에서 마감을 해제하세요.`}
              </Alert>
            ) : null}

            <Box
              aria-label="입고 요약"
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
                  <InfoItem label="입고일">{item.receiptDt || '-'}</InfoItem>
                  <InfoItem label="담당자">{item.receiverName || '-'}</InfoItem>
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
              aria-label="입고 기본정보"
              sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}
            >
              <InfoGroup title="입고 정보">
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
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>입고 품목</Typography>
                <Chip size="small" variant="outlined" label={`${details.length}건`} />
              </Stack>
              <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
                <Table
                  size="small"
                  aria-label="입고 품목 목록"
                  sx={{
                    minWidth: 600,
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
                      <TableCell align="right">입고수량</TableCell>
                      <TableCell align="right">입고단가</TableCell>
                      <TableCell align="right">합계</TableCell>
                      <TableCell align="center">마감월</TableCell>
                      <TableCell align="center">진행상태</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {details.length ? (
                      details.map((detail) => {
                        const step = closingStepOf(detail);
                        return (
                          <TableRow
                            key={detail.purchaseReceiptDetailId}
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
                            <TableCell align="right">{formatNumber(detail.receiptQty)}</TableCell>
                            <TableCell align="right">{formatNumber(detail.unitPrice)}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>
                              {formatNumber(detail.totalAmt)}
                            </TableCell>
                            <TableCell align="center">{formatMonth(detail.closingMonth) || '-'}</TableCell>
                            <TableCell align="center">
                              <Chip size="small" color={step.color} label={step.label} />
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          등록된 입고 품목이 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
            <OwnerCommentsSection
              ownerType="PURCHASE_RECEIPT"
              ownerId={item.purchaseReceiptId}
              renderContentPreview={renderGroupwareLinkPreview}
              reloadKey={commentsReloadKey}
            />
          </Stack>
        ) : null}
      </PostDetailPanel>
      <ChangeHistoryDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        docType="PURCHASE_RECEIPT"
        docId={item?.purchaseReceiptId}
        description={item ? `입고번호: ${item.receiptNo}` : undefined}
      />
    </PageAreaOverlay>
  );
}
