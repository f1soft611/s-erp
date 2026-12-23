import HistoryIcon from '@mui/icons-material/History';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import {
  Alert,
  Box,
  Chip,
  Divider,
  IconButton,
  Link,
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
import type { PurchaseOutboundRequestDetailItem, PurchaseOutboundRequestItem } from '../../request/types/purchaseOutboundRequest.types';
import { purchaseOutboundStatusLabel, summarizeOutboundByItem } from '../services/purchaseOutboundStatus.service';
import type { PurchaseOutboundHistoryRow } from '../types/purchaseOutboundStatus.types';

type Props = {
  item: PurchaseOutboundRequestItem | null;
  history: PurchaseOutboundHistoryRow[];
  loading: boolean;
  error: string;
  /** 의뢰가 정상 상태이고 수정 권한이 있을 때만 수정 메뉴를 보인다 */
  canEditRequest: boolean;
  /** 출고 번호를 눌러 출고 창을 열 수 있는지(출고등록 메뉴 읽기 권한) */
  canOpenOutbound: boolean;
  /** 출고 창이 수정 모드로 열릴 수 있는지(출고등록 수정·삭제 권한) */
  canEditOutbound: boolean;
  canceled: boolean;
  onClose: () => void;
  onViewRequest: () => void;
  onEditRequest: () => void;
  onShare: () => void;
  onOpenOutbound: (purchaseOutboundId: number, mode: 'view' | 'edit') => void;
};

type OutboundStep = 'NONE' | 'PARTIAL' | 'DONE';

const STEP_LABELS: Record<OutboundStep, string> = { NONE: '미출고', PARTIAL: '부분출고', DONE: '출고완료' };
const STEP_COLORS: Record<OutboundStep, 'default' | 'warning' | 'success'> = { NONE: 'default', PARTIAL: 'warning', DONE: 'success' };

/** 의뢰 품목 행의 출고 진행 단계. outboundQty는 이 행의 정상 출고 합계다. */
function outboundStepOf(detail: PurchaseOutboundRequestDetailItem): OutboundStep {
  const outbound = detail.outboundQty ?? 0;
  if (outbound <= 0) return 'NONE';
  return outbound >= detail.requestQty ? 'DONE' : 'PARTIAL';
}

function formatQty(value: number | null | undefined) {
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
      <IconButton aria-label="출고의뢰 더보기" size="small" onClick={(event) => setAnchor(event.currentTarget)}>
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

const headerTableSx = {
  '& .MuiTableCell-head': { bgcolor: 'action.hover', color: 'text.secondary', fontWeight: 700, whiteSpace: 'nowrap' },
  '& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root': { borderBottom: 0 },
} as const;
const tableSx = { border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' } as const;

export function PurchaseOutboundStatusDetailPanel({
  item,
  history,
  loading,
  error,
  canEditRequest,
  canOpenOutbound,
  canEditOutbound,
  canceled,
  onClose,
  onViewRequest,
  onEditRequest,
  onShare,
  onOpenOutbound,
}: Props) {
  const [requestHistoryOpen, setRequestHistoryOpen] = useState(false);
  const [outboundHistoryTarget, setOutboundHistoryTarget] = useState<PurchaseOutboundHistoryRow | null>(null);
  const commentsReloadKey = useReloadKey(item, item?.purchaseOutboundRequestId);
  const details = item?.details ?? [];
  const writerName = item?.createdByName || '-';
  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel bordered
        title="출고의뢰 상세"
        subtitle={item ? `의뢰번호: ${item.requestNo}` : undefined}
        onClose={onClose}
        isLoading={loading && item === null}
        loadingLabel="출고의뢰 상세를 불러오는 중입니다."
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
                <Chip size="small" color={canceled ? 'default' : 'primary'} label={purchaseOutboundStatusLabel(canceled ? 'CANCELED' : 'ACTIVE')} />
                <Divider orientation="vertical" flexItem />
                <ActionsMenu
                  canEdit={canEditRequest && !canceled}
                  onView={onViewRequest}
                  onEdit={onEditRequest}
                  onHistory={() => setRequestHistoryOpen(true)}
                  onShare={onShare}
                />
              </Stack>
            </Stack>

            <Box
              aria-label="출고의뢰 요약"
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
                <Typography variant="caption" color="text.secondary" component="div">요청자</Typography>
                <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {item.requesterName || '-'}
                </Typography>
                <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                  <InfoItem label="의뢰일">{item.requestDt || '-'}</InfoItem>
                  <InfoItem label="요청부서">{item.requestDeptName || '-'}</InfoItem>
                </Stack>
              </Box>
              <Box sx={{ minWidth: { sm: 150 }, textAlign: { sm: 'right' } }}>
                <Typography variant="caption" color="text.secondary" component="div">품목 수</Typography>
                <Typography variant="h5" component="div" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                  {`${details.length}건`}
                </Typography>
              </Box>
            </Box>

            <Box
              aria-label="출고의뢰 기본정보"
              sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}
            >
              <InfoGroup title="변경 정보">
                <InfoItem label="수정자">{item.updatedByName || '-'}</InfoItem>
                <InfoItem label="수정일시">{item.updatedAt || '-'}</InfoItem>
              </InfoGroup>
              <InfoGroup title="비고">
                <InfoItem label="비고" wide>{item.remark || '-'}</InfoItem>
              </InfoGroup>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>출고의뢰 품목</Typography>
                <Chip size="small" variant="outlined" label={`${details.length}건`} />
              </Stack>
              <TableContainer sx={tableSx}>
                <Table size="small" aria-label="출고의뢰 품목 목록" sx={{ minWidth: 560, ...headerTableSx }}>
                  <TableHead>
                    <TableRow>
                      <TableCell align="center">순번</TableCell>
                      <TableCell>품목코드</TableCell>
                      <TableCell>품목명</TableCell>
                      <TableCell align="right">요청량</TableCell>
                      <TableCell align="right">출고량</TableCell>
                      <TableCell align="center">불출요청일</TableCell>
                      <TableCell align="center">사용용도</TableCell>
                      <TableCell align="center">진행상태</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {details.length ? (
                      details.map((detail) => {
                        const step = outboundStepOf(detail);
                        return (
                          <TableRow
                            key={detail.purchaseOutboundRequestDetailId}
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
                            <TableCell align="right">{formatQty(detail.requestQty)}</TableCell>
                            <TableCell align="right">{formatQty(detail.outboundQty ?? 0)}</TableCell>
                            <TableCell align="center">{detail.outRequestDt || '-'}</TableCell>
                            <TableCell align="center">{detail.useTypeName ?? detail.useType}</TableCell>
                            <TableCell align="center">
                              <Chip size="small" color={STEP_COLORS[step]} label={STEP_LABELS[step]} />
                            </TableCell>
                          </TableRow>
                        );
                      })
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          등록된 출고의뢰 품목이 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>

            <Typography variant="subtitle2" component="h3">
              출고 이력
            </Typography>
            {history.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                출고 이력이 없습니다.
              </Typography>
            ) : (
              <TableContainer sx={tableSx}>
                <Table size="small" aria-label="출고 이력 목록" sx={{ minWidth: 920, ...headerTableSx }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>출고번호</TableCell>
                      <TableCell align="center">출고일</TableCell>
                      <TableCell align="center">담당자</TableCell>
                      <TableCell align="center">순번</TableCell>
                      <TableCell>품목명</TableCell>
                      <TableCell align="right">출고량</TableCell>
                      <TableCell align="center">출고창고</TableCell>
                      <TableCell>LOT번호</TableCell>
                      <TableCell align="center">소비기한</TableCell>
                      <TableCell align="center">제조일</TableCell>
                      <TableCell align="center">Location</TableCell>
                      <TableCell align="center">상태</TableCell>
                      <TableCell align="center">이력</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {history.map((row, index) => (
                      // 같은 의뢰 품목이 LOT별로 나뉘면 출고번호·순번이 같으므로 순서까지 키에 넣는다.
                      <TableRow
                        key={`${row.purchaseOutboundId}-${row.requestLineNo}-${index}`}
                        sx={{ '&:nth-of-type(even)': { bgcolor: 'action.hover' } }}
                      >
                        <TableCell>
                          {canOpenOutbound ? (
                            <Link
                              component="button"
                              type="button"
                              underline="hover"
                              aria-label={`${row.outboundNo} 출고 보기`}
                              onClick={() =>
                                onOpenOutbound(row.purchaseOutboundId, canEditOutbound && row.status === 'ACTIVE' ? 'edit' : 'view')
                              }
                              sx={{ fontWeight: 600, fontSize: 'inherit', verticalAlign: 'baseline' }}
                            >
                              {row.outboundNo}
                            </Link>
                          ) : (
                            row.outboundNo
                          )}
                        </TableCell>
                        <TableCell align="center">{row.outboundDt}</TableCell>
                        <TableCell align="center">{row.outbounderName ?? '-'}</TableCell>
                        <TableCell align="center">{row.requestLineNo}</TableCell>
                        <TableCell>{row.materialName ?? '-'}</TableCell>
                        <TableCell align="right">{formatQty(row.outboundQty)}</TableCell>
                        <TableCell align="center">{row.warehouseName ?? '-'}</TableCell>
                        <TableCell>{row.lotNo || '-'}</TableCell>
                        <TableCell align="center">{row.expireDt || '-'}</TableCell>
                        <TableCell align="center">{row.manufactureDt || '-'}</TableCell>
                        <TableCell align="center">{row.locationCode || '-'}</TableCell>
                        <TableCell align="center">{purchaseOutboundStatusLabel(row.status)}</TableCell>
                        <TableCell align="center">
                          <IconButton
                            size="small"
                            aria-label={`${row.outboundNo} 변경 이력`}
                            onClick={() => setOutboundHistoryTarget(row)}
                          >
                            <HistoryIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {history.some((row) => row.status === 'ACTIVE') ? (
              <Typography variant="body2" color="text.secondary" aria-label="품목별 출고 합계">
                품목별 출고 합계 ·{' '}
                {summarizeOutboundByItem(history)
                  .map((total) => `${total.requestLineNo}. ${total.materialName} ${formatQty(total.qty)} (LOT ${total.lotCount}건)`)
                  .join(' · ')}
              </Typography>
            ) : null}
            <OwnerCommentsSection
              ownerType="PURCHASE_OUTBOUND_REQUEST"
              ownerId={item.purchaseOutboundRequestId}
              renderContentPreview={renderGroupwareLinkPreview}
              reloadKey={commentsReloadKey}
            />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <ChangeHistoryDialog
          open={requestHistoryOpen}
          onClose={() => setRequestHistoryOpen(false)}
          docType="PURCHASE_OUTBOUND_REQUEST"
          docId={item.purchaseOutboundRequestId}
          description={`의뢰번호: ${item.requestNo}`}
        />
      ) : null}
      {outboundHistoryTarget ? (
        <ChangeHistoryDialog
          open
          onClose={() => setOutboundHistoryTarget(null)}
          docType="PURCHASE_OUTBOUND"
          docId={outboundHistoryTarget.purchaseOutboundId}
          description={`출고번호: ${outboundHistoryTarget.outboundNo}`}
        />
      ) : null}
    </PageAreaOverlay>
  );
}
