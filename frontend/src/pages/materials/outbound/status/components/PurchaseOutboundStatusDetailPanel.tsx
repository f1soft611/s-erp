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
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import type { PurchaseOutboundRequestItem } from '../../request/types/purchaseOutboundRequest.types';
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

function formatQty(value: number | null | undefined) {
  return value == null ? '-' : Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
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
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onView();
          }}
        >
          자세히보기
        </MenuItem>
        {canEdit ? (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onEdit();
            }}
          >
            수정
          </MenuItem>
        ) : null}
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onHistory();
          }}
        >
          이력보기
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onShare();
          }}
        >
          링크 복사
        </MenuItem>
      </Menu>
    </>
  );
}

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
  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel
        title="출고의뢰 상세"
        subtitle={item ? `의뢰번호: ${item.requestNo}` : undefined}
        onClose={onClose}
        isLoading={loading && item === null}
        loadingLabel="출고의뢰 상세를 불러오는 중입니다."
      >
        {error ? <Alert severity="error">{error}</Alert> : null}
        {item ? (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">
                작성 {item.createdByName ?? '-'} · {item.createdAt ?? '-'}
                {item.updatedAt ? ` / 수정 ${item.updatedByName ?? '-'} · ${item.updatedAt}` : ''}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip
                  size="small"
                  color={canceled ? 'default' : 'primary'}
                  label={purchaseOutboundStatusLabel(canceled ? 'CANCELED' : 'ACTIVE')}
                />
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
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
                gap: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: 2,
                bgcolor: 'action.hover',
              }}
            >
              <InfoItem label="의뢰일">{item.requestDt || '-'}</InfoItem>
              <InfoItem label="요청자">{item.requesterName || '-'}</InfoItem>
              <InfoItem label="요청부서">{item.requestDeptName || '-'}</InfoItem>
              <InfoItem label="품목 수">{`${item.details.length}건`}</InfoItem>
            </Box>
            <InfoItem label="비고">{item.remark || '-'}</InfoItem>
            <TableContainer sx={tableSx}>
              <Table size="small" aria-label="출고의뢰 품목 목록" sx={{ minWidth: 560 }}>
                <TableHead>
                  <TableRow>
                    <TableCell align="center">순번</TableCell>
                    <TableCell>품목코드</TableCell>
                    <TableCell>품목명</TableCell>
                    <TableCell align="right">요청량</TableCell>
                    <TableCell align="right">출고량</TableCell>
                    <TableCell align="center">불출요청일</TableCell>
                    <TableCell align="center">사용용도</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {item.details.map((detail) => (
                    <TableRow key={detail.purchaseOutboundRequestDetailId}>
                      <TableCell align="center">{detail.lineNo}</TableCell>
                      <TableCell>{detail.materialCode ?? '-'}</TableCell>
                      <TableCell>{detail.materialName ?? '-'}</TableCell>
                      <TableCell align="right">{formatQty(detail.requestQty)}</TableCell>
                      <TableCell align="right">{formatQty(detail.outboundQty ?? 0)}</TableCell>
                      <TableCell align="center">{detail.outRequestDt || '-'}</TableCell>
                      <TableCell align="center">{detail.useTypeName ?? detail.useType}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <Typography variant="subtitle2" component="h3">
              출고 이력
            </Typography>
            {history.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                출고 이력이 없습니다.
              </Typography>
            ) : (
              <TableContainer sx={tableSx}>
                <Table size="small" aria-label="출고 이력 목록" sx={{ minWidth: 920, '& .MuiTableCell-head': { whiteSpace: 'nowrap' } }}>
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
                      <TableRow key={`${row.purchaseOutboundId}-${row.requestLineNo}-${index}`}>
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
