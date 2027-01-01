import {
  Button,
  Box,
  Chip,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { PanelLoadError } from '../../../../../shared/hooks/useInitialLoadState';
import { useState, type ReactNode } from 'react';
import { ChangeHistoryPanel } from '../../../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { OwnerCommentsSection } from '../../../../../shared/components/feed/OwnerCommentsSection';
import { useReloadKey } from '../../../../../shared/comments/useReloadKey';
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { useCopySalesDocumentLink } from '../../../../../shared/hooks/useCopySalesDocumentLink';
import { ProfileAvatar } from '../../../../../shared/components/ProfileAvatar';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import { usePolicyDecimalRule } from '../../../../../shared/grid-decimal-policy/gridDecimalPolicyContext';
import { getDecimalColumnContract, resolveDecimalColumn } from '../../../../../shared/services/decimalColumnContract';
import { formatSalesOrderAmount, type SalesAmountRule } from '../../create/data/salesOrderAmounts';
import type { SalesOrderItem } from '../../create/types/salesOrder.types';
import { SalesOrderAttachmentsReadOnly } from '../../create/components/SalesOrderAttachments';
import { SalesStatusBadge } from '../../../shared/SalesStatusBadge';
import { SalesOrderActionsMenu } from './SalesOrderActionsMenu';
import { SalesOrderPrintDialog } from './SalesOrderPrintDialog';
import {
  getSalesOrderCodeLabel,
  type SalesOrderCodeOption,
} from '../../services/salesOrderCommonCode.service';
import { renderGroupwareLinkPreview } from '../../../../groupware/shared/components/renderGroupwareLinkPreview';

type SalesOrderStatusDetailPanelProps = {
  order: SalesOrderItem | null;
  loading: boolean;
  loadError: PanelLoadError | null;
  onRetry: () => void;
  canEdit: boolean;
  orderStatusOptions: SalesOrderCodeOption[];
  progressStatusOptions: SalesOrderCodeOption[];
  deliveryMethodOptions: SalesOrderCodeOption[];
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
};

function formatAmount(value: number | string | null | undefined, rule?: SalesAmountRule) {
  if (value == null) return '-';
  return formatSalesOrderAmount(value, rule);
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

export function SalesOrderStatusDetailPanel({
  order,
  loading,
  loadError,
  onRetry,
  canEdit,
  orderStatusOptions,
  progressStatusOptions,
  deliveryMethodOptions,
  onClose,
  onView,
  onEdit,
}: SalesOrderStatusDetailPanelProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const copyLink = useCopySalesDocumentLink();
  // 본문+댓글을 단일 스피너로 표시하기 위해 댓글 조회 완료 owner를 추적한다.
  const [settledOwnerId, setSettledOwnerId] = useState<number | null>(null);
  // 저장 후 본문이 재조회되면 댓글(시스템 댓글)도 조용히 다시 조회한다.
  const commentsReloadKey = useReloadKey(order, order?.salesOrderId);
  const policy = usePolicyDecimalRule();
  const contract = getDecimalColumnContract('sales.order');
  const quantityRule = policy && resolveDecimalColumn(contract.orderQty, policy);
  const priceRule = policy && resolveDecimalColumn(contract.unitPrice, policy);
  const amountRule = policy && resolveDecimalColumn(contract.totalAmount, policy);
  const totalRule = policy && resolveDecimalColumn(contract.orderTotal, policy);
  const writerName = order?.createdByName || order?.createdBy || '-';

  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel bordered
        title="수주 상세"
        subtitle={order ? `수주번호: ${order.orderNo}` : undefined}
        onClose={onClose}
        isLoading={(loading && order === null) || (order !== null && settledOwnerId !== order.salesOrderId)}
        keepChildrenMountedWhileLoading
        loadingLabel="수주 상세를 불러오는 중입니다."
        loadError={loadError}
        onRetry={onRetry}
      >
        {order ? (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack
              direction="row"
              spacing={1.5}
              sx={{
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                rowGap: 1,
                minWidth: 0,
              }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0, flex: '1 1 220px' }}>
                <ProfileAvatar
                  name={writerName}
                  imageUrl={order.createdByProfileImage}
                  fallback={writerName.slice(0, 1)}
                  sx={{ width: 40, height: 40, flexShrink: 0 }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                    {writerName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    작성자 · 등록 {order.createdAt ?? '-'}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <SalesStatusBadge
                  status={order.status}
                  label={getSalesOrderCodeLabel(orderStatusOptions, order.status)}
                />
                <Divider orientation="vertical" flexItem />
                <SalesOrderActionsMenu
                  canEdit={canEdit}
                  onView={onView}
                  onEdit={onEdit}
                  onShare={() => { void copyLink('sales-order', order.salesOrderId); }}
                  onPrint={() => setPrintOpen(true)}
                  onHistory={() => setHistoryOpen(true)}
                />
              </Stack>
            </Stack>

            <Box
              aria-label="수주 요약"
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
                <Typography variant="caption" color="text.secondary" component="div">
                  거래처
                </Typography>
                <Typography
                  variant="h6"
                  component="div"
                  sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}
                >
                  {order.customerName || '-'}
                </Typography>
                <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                  <InfoItem label="수주일자">{order.orderDt || '-'}</InfoItem>
                  <InfoItem label="납기일자">{order.deliveryDt || '-'}</InfoItem>
                </Stack>
              </Box>
              <Box sx={{ minWidth: { sm: 150 }, textAlign: { sm: 'right' } }}>
                <Typography variant="caption" color="text.secondary" component="div">
                  총 합계
                </Typography>
                <Typography
                  variant="h5"
                  component="div"
                  sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatAmount(order.totalAmt, totalRule)}
                </Typography>
              </Box>
            </Box>

            <Box
              aria-label="수주 기본정보"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 1.5,
              }}
            >
              <InfoGroup title="수주 정보">
                <InfoItem label="견적번호">{order.quotNo || '-'}</InfoItem>
                <InfoItem label="배송방법">
                  {getSalesOrderCodeLabel(deliveryMethodOptions, order.deliveryMethod) || '-'}
                </InfoItem>
              </InfoGroup>
              <InfoGroup title="납품 정보">
                <InfoItem label="납품장소" wide>{order.deliveryPlace || '-'}</InfoItem>
                <InfoItem label="비고" wide>{order.remark || '-'}</InfoItem>
              </InfoGroup>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>
                  수주 품목
                </Typography>
                <Chip size="small" variant="outlined" label={`${order.details.length}건`} />
              </Stack>
              <TableContainer
                sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}
              >
                <Table
                  size="small"
                  aria-label="수주 품목 목록"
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
                      <TableCell align="center">No</TableCell>
                      <TableCell>품목코드</TableCell>
                      <TableCell>품목명</TableCell>
                      <TableCell align="right">수량</TableCell>
                      <TableCell align="right">단가</TableCell>
                      <TableCell align="right">합계</TableCell>
                      <TableCell align="center">납기</TableCell>
                      <TableCell align="center">진행상태</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {order.details.length ? (
                      order.details.map((detail) => (
                        <TableRow
                          key={detail.salesOrderDetailId}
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
                          <TableCell align="right">{formatAmount(detail.orderQty, quantityRule)}</TableCell>
                          <TableCell align="right">{formatAmount(detail.unitPrice, priceRule)}</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700 }}>
                            {formatAmount(detail.totalAmt, amountRule)}
                          </TableCell>
                          <TableCell align="center">{detail.deliveryDt || '-'}</TableCell>
                          <TableCell align="center">
                            <SalesStatusBadge
                              status={detail.lineStatus}
                              label={getSalesOrderCodeLabel(progressStatusOptions, detail.lineStatus)}
                            />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={8} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          등록된 수주 품목이 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
            <SalesOrderAttachmentsReadOnly orderId={order.salesOrderId} refreshKey={commentsReloadKey} />
            <OwnerCommentsSection ownerType="SALES_ORDER" ownerId={order.salesOrderId} renderContentPreview={renderGroupwareLinkPreview} onSettled={setSettledOwnerId} reloadKey={commentsReloadKey} />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {order && printOpen ? (
        <SalesOrderPrintDialog
          key={order.salesOrderId}
          order={order}
          onClose={() => setPrintOpen(false)}
          orderStatusOptions={orderStatusOptions}
          progressStatusOptions={progressStatusOptions}
          deliveryMethodOptions={deliveryMethodOptions}
          rules={{ quantity: quantityRule, price: priceRule, amount: amountRule, total: totalRule }}
        />
      ) : null}
      {order ? (
        <CommonDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          title="변경 이력"
          actions={<Button onClick={() => setHistoryOpen(false)}>닫기</Button>}
          description={`수주번호: ${order.orderNo}`}
          size="lg"
        >
          <ChangeHistoryPanel docType="SALES_ORDER" docId={order.salesOrderId} />
        </CommonDialog>
      ) : null}
    </PageAreaOverlay>
  );
}
