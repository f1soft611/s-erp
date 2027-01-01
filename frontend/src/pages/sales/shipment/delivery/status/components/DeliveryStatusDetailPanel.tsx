import { Fragment, useState, type ReactNode } from 'react';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import {
  Button,
  Box, Chip, Divider, IconButton, Menu, MenuItem, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import { OwnerCommentsSection } from '../../../../../../shared/components/feed/OwnerCommentsSection';
import { useReloadKey } from '../../../../../../shared/comments/useReloadKey';
import type { PanelLoadError } from '../../../../../../shared/hooks/useInitialLoadState';
import { ChangeHistoryPanel } from '../../../../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../../../../shared/components/CommonDialog';
import { PostDetailPanel } from '../../../../../../shared/components/feed/PostDetailPanel';
import { ProfileAvatar } from '../../../../../../shared/components/ProfileAvatar';
import { useCopySalesDocumentLink } from '../../../../../../shared/hooks/useCopySalesDocumentLink';
import { PageAreaOverlay } from '../../../../../../shared/components/view-mode/PageAreaOverlay';
import { usePolicyDecimalRule } from '../../../../../../shared/grid-decimal-policy/gridDecimalPolicyContext';
import { getDecimalColumnContract, resolveDecimalColumn } from '../../../../../../shared/services/decimalColumnContract';
import { formatSalesOrderAmount, type SalesAmountRule } from '../../../../order/create/data/salesOrderAmounts';
import { getSalesOrderCodeLabel, type SalesOrderCodeOption } from '../../../../order/services/salesOrderCommonCode.service';
import { SalesStatusBadge } from '../../../../shared/SalesStatusBadge';
import type { DeliveryItem } from '../../create/types/salesDelivery.types';
import { StockPendingBanner, StockStatusChip } from '../../../../../../shared/components/stock-pick';
import { DeliveryStockLines } from './DeliveryStockLines';
import { renderGroupwareLinkPreview } from '../../../../../groupware/shared/components/renderGroupwareLinkPreview';

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="body2" component="div" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{children || '-'}</Typography>
  </Box>;
}
function InfoGroup({ title, children }: { title: string; children: ReactNode }) {
  return <Box role="group" aria-label={title} sx={{ minWidth: 0, border: '1px solid', borderColor: 'divider', borderRadius: 1, p: { xs: 1.5, sm: 2 }, bgcolor: 'background.paper' }}>
    <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>{title}</Typography>
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>{children}</Box>
  </Box>;
}
const amount = (value: number | string, rule?: SalesAmountRule) => formatSalesOrderAmount(value, rule);

export function DeliveryStatusDetailPanel({ item, loading, loadError, onRetry, canEdit, deliveryMethodOptions = [], onClose, onView, onEdit }: {
  item: DeliveryItem | null; loading: boolean; loadError: PanelLoadError | null; onRetry: () => void; canEdit: boolean; deliveryMethodOptions?: SalesOrderCodeOption[];
  onClose: () => void; onView: () => void; onEdit: () => void;
}) {
  const policy = usePolicyDecimalRule();
  const contract = getDecimalColumnContract('sales.delivery');
  const quantityRule = policy && resolveDecimalColumn(contract.deliveryQty, policy);
  const priceRule = policy && resolveDecimalColumn(contract.unitPrice, policy);
  const amountRule = policy && resolveDecimalColumn(contract.totalAmt, policy);
  const totalRule = policy && resolveDecimalColumn(contract.deliveryTotal, policy);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const copyLink = useCopySalesDocumentLink();
  // 본문+댓글을 단일 스피너로 표시하기 위해 댓글 조회 완료 owner를 추적한다.
  const [settledOwnerId, setSettledOwnerId] = useState<number | null>(null);
  // 저장 후 본문이 재조회되면 댓글(시스템 댓글)도 조용히 다시 조회한다.
  const commentsReloadKey = useReloadKey(item, item?.salesDeliveryId);
  const pendingCount = item ? item.details.filter((detail) => detail.stockStatus === 'PENDING').length : 0;
  const writer = item?.createdByName || item?.createdBy || '-';
  return <PageAreaOverlay onClose={onClose}>
    <PostDetailPanel bordered title="출하 상세" subtitle={item ? `출하번호: ${item.deliveryNo}` : undefined}
      onClose={onClose} isLoading={(loading && !item) || (item !== null && settledOwnerId !== item.salesDeliveryId)} keepChildrenMountedWhileLoading loadingLabel="출하 상세를 불러오는 중입니다." loadError={loadError} onRetry={onRetry}>
      {item ? <Stack spacing={2} sx={{ minWidth: 0 }}>
        <StockPendingBanner count={pendingCount} onProcess={canEdit ? onEdit : undefined} />
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0, flex: '1 1 220px' }}>
            <ProfileAvatar name={writer} imageUrl={item.createdByProfileImage} fallback={writer.slice(0, 1)}
              sx={{ width: 40, height: 40, flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{writer}</Typography>
              <Typography variant="caption" color="text.secondary">작성자 · 등록 {item.createdAt ?? '-'}</Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Chip size="small" color="primary" label={item.deliveryType === 'ORDER' ? '수주출하' : '직출하'} />
            <Divider orientation="vertical" flexItem />
            <IconButton size="small" aria-label="출하 더보기" aria-haspopup="menu" aria-expanded={Boolean(anchor)}
              onClick={(event) => setAnchor(event.currentTarget)}><MoreVertIcon fontSize="small" /></IconButton>
            <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
              <MenuItem onClick={() => { setAnchor(null); onView(); }}>자세히보기</MenuItem>
              <MenuItem onClick={() => { setAnchor(null); void copyLink('sales-delivery', item.salesDeliveryId); }}>문서 공유하기</MenuItem>
              <Divider />
              <MenuItem onClick={() => { setAnchor(null); setHistoryOpen(true); }}>이력보기</MenuItem>
              {canEdit ? <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem> : null}
            </Menu>
          </Stack>
        </Stack>
        <Box aria-label="출하 요약" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
          alignItems: 'center', gap: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', borderRadius: 1, p: { xs: 2, sm: 2.5 }, bgcolor: 'action.hover' }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" component="div">거래처</Typography>
            <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{item.customerName || '-'}</Typography>
            <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
              <InfoItem label="출하일자">{item.deliveryDt}</InfoItem>
              <InfoItem label="연결 수주번호">{item.orderNo}</InfoItem>
            </Stack>
          </Box>
          <Box sx={{ minWidth: { sm: 150 }, textAlign: { sm: 'right' } }}>
            <Typography variant="caption" color="text.secondary" component="div">총 합계</Typography>
            <Typography variant="h5" component="div" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{amount(item.totalAmt, totalRule)}</Typography>
          </Box>
        </Box>
        <Box aria-label="출하 기본정보" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
          <InfoGroup title="출하 정보"><InfoItem label="출하장소">{item.deliveryPlace}</InfoItem><InfoItem label="배송방법">{getSalesOrderCodeLabel(deliveryMethodOptions, item.deliveryMethod)}</InfoItem></InfoGroup>
          <InfoGroup title="추가 정보"><InfoItem label="거래처코드">{item.customerCode}</InfoItem><InfoItem label="비고">{item.remark}</InfoItem></InfoGroup>
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
            <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>출하 품목</Typography>
            <Chip size="small" variant="outlined" label={`${item.details.length}건`} />
          </Stack>
          <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
            <Table size="small" aria-label="출하 품목 목록" sx={{ minWidth: 560,
              '& .MuiTableCell-head': { bgcolor: 'action.hover', color: 'text.secondary', fontWeight: 700, whiteSpace: 'nowrap' },
              '& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root': { borderBottom: 0 } }}>
              <TableHead><TableRow>
                <TableCell align="center">행</TableCell><TableCell>품목코드</TableCell><TableCell>품목명</TableCell>
                <TableCell align="right">수량</TableCell><TableCell align="right">단가</TableCell><TableCell align="right">합계</TableCell>
                <TableCell align="center">상태</TableCell>
              </TableRow></TableHead>
              <TableBody>{item.details.length ? item.details.map((detail, index) => {
                const rowSx = { bgcolor: index % 2 ? 'action.hover' : undefined };
                const stockLines = detail.stockStatus === 'APPLIED' && (detail.warehouseName || detail.lots?.length) ? <DeliveryStockLines detail={detail} /> : null;
                return <Fragment key={detail.salesDeliveryDetailId}>
                <TableRow sx={{ ...rowSx, ...(stockLines ? { '& .MuiTableCell-root': { borderBottom: 0 } } : {}) }}>
                  <TableCell align="center">{detail.lineNo}</TableCell>
                  <TableCell><Typography variant="caption" color="text.secondary">{detail.materialCode || '-'}</Typography></TableCell>
                  <TableCell sx={{ minWidth: 120 }}><Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{detail.materialName || '-'}</Typography>
                    {detail.stockStatus === 'PENDING' ? <Box sx={{ mt: 0.5 }}><StockStatusChip status="PENDING" /></Box> : null}</TableCell>
                  <TableCell align="right">{amount(detail.deliveryQty, quantityRule)}</TableCell><TableCell align="right">{amount(detail.unitPrice, priceRule)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>{amount(detail.totalAmt, amountRule)}</TableCell>
                  <TableCell align="center"><SalesStatusBadge status={detail.detailStatus} /></TableCell>
                </TableRow>
                {stockLines ? <TableRow sx={rowSx}><TableCell colSpan={7} sx={{ py: 0 }}>{stockLines}</TableCell></TableRow> : null}
                </Fragment>;
              }) : <TableRow><TableCell colSpan={7} align="center" sx={{ py: 3, color: 'text.secondary' }}>등록된 출하 품목이 없습니다.</TableCell></TableRow>}</TableBody>
            </Table>
          </TableContainer>
        </Box>
        <OwnerCommentsSection ownerType="SALES_DELIVERY" ownerId={item.salesDeliveryId} renderContentPreview={renderGroupwareLinkPreview} onSettled={setSettledOwnerId} reloadKey={commentsReloadKey} />
      </Stack> : null}
    </PostDetailPanel>
    {item ? <CommonDialog open={historyOpen} onClose={() => setHistoryOpen(false)}
      title="변경 이력"
      actions={<Button onClick={() => setHistoryOpen(false)}>닫기</Button>} description={`출하번호: ${item.deliveryNo}`} size="lg" fullScreenOnMobile>
      <ChangeHistoryPanel docType="SALES_DELIVERY" docId={item.salesDeliveryId} />
    </CommonDialog> : null}
  </PageAreaOverlay>;
}
