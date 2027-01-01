import { useState, type ReactNode } from 'react';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { Box, Button, Chip, Divider, IconButton, Menu, MenuItem, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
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
import { SalesStatusBadge } from '../../../../shared/SalesStatusBadge';
import type { StatementItem } from '../../types/salesStatement.types';
import { StockPendingIncludedAlert } from '../../../../../../shared/components/stock-pick';
import { renderGroupwareLinkPreview } from '../../../../../groupware/shared/components/renderGroupwareLinkPreview';

const amount = (value: number | string, rule?: SalesAmountRule) => formatSalesOrderAmount(value, rule);
function InfoItem({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <Box sx={{ minWidth: 0, gridColumn: wide ? '1 / -1' : undefined }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="body2" component="div" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>;
}
function InfoGroup({ title, children }: { title: string; children: ReactNode }) {
  return <Box role="group" aria-label={title} sx={{
    minWidth: 0, border: '1px solid', borderColor: 'divider',
    borderRadius: 1, p: { xs: 1.5, sm: 2 }, bgcolor: 'background.paper',
  }}>
    <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>{title}</Typography>
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
      {children}
    </Box>
  </Box>;
}
export function StatementDetailPanel({ item, loading, loadError, onRetry, canEdit, onClose, onView, onEdit, onPrint }: {
  item: StatementItem | null; loading: boolean; loadError: PanelLoadError | null; onRetry: () => void; canEdit: boolean;
  onClose: () => void; onView: () => void; onEdit: () => void; onPrint: () => void;
}) {
  const policy = usePolicyDecimalRule();
  const contract = getDecimalColumnContract('sales.delivery');
  const quantityRule = policy && resolveDecimalColumn(contract.deliveryQty, policy);
  const priceRule = policy && resolveDecimalColumn(contract.unitPrice, policy);
  const lineRule = policy && resolveDecimalColumn(contract.totalAmt, policy);
  const amountRule = policy && resolveDecimalColumn(contract.deliveryTotal, policy);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const copyLink = useCopySalesDocumentLink();
  // 본문+댓글을 단일 스피너로 표시하기 위해 댓글 조회 완료 owner를 추적한다.
  const [settledOwnerId, setSettledOwnerId] = useState<number | null>(null);
  // 저장 후 본문이 재조회되면 댓글(시스템 댓글)도 조용히 다시 조회한다.
  const commentsReloadKey = useReloadKey(item, item?.salesStatementId);
  const pendingCount = item ? item.details.filter((row) => row.stockPending === true).length : 0;
  const writer = item?.createdByName || item?.createdBy || '-';
  return <PageAreaOverlay onClose={onClose}>
    <PostDetailPanel bordered title="거래명세서 상세" subtitle={item ? `명세번호: ${item.statementNo}` : undefined}
      onClose={onClose} isLoading={(loading && !item) || (item !== null && settledOwnerId !== item.salesStatementId)} keepChildrenMountedWhileLoading loadingLabel="거래명세서를 불러오는 중입니다." loadError={loadError} onRetry={onRetry}>
      {item ? <Stack spacing={2} sx={{ minWidth: 0 }}>
        <StockPendingIncludedAlert count={pendingCount} />
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
            <ProfileAvatar name={writer} imageUrl={item.createdByProfileImage} fallback={writer.slice(0, 1)}
              sx={{ width: 40, height: 40, flexShrink: 0 }} />
            <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{writer}</Typography>
              <Typography variant="caption" color="text.secondary">작성자 · 등록 {item.createdAt ?? '-'}</Typography></Box>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Chip size="small" color="primary" label={item.deliveryType === 'ORDER' ? '수주출하' : '직출하'} />
            <Divider orientation="vertical" flexItem />
            <IconButton size="small" aria-label="거래명세서 더보기" aria-haspopup="menu" aria-expanded={Boolean(anchor)}
              onClick={(event) => setAnchor(event.currentTarget)}><MoreVertIcon fontSize="small" /></IconButton>
            <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
              <MenuItem onClick={() => { setAnchor(null); onView(); }}>자세히보기</MenuItem>
              <MenuItem onClick={() => { setAnchor(null); void copyLink('sales-statement', item.salesStatementId); }}>문서 공유하기</MenuItem>
              <Divider />
              <MenuItem onClick={() => { setAnchor(null); setHistoryOpen(true); }}>이력보기</MenuItem>
              {canEdit ? <MenuItem onClick={() => { setAnchor(null); onEdit(); }}>수정</MenuItem> : null}
              <MenuItem onClick={() => { setAnchor(null); onPrint(); }}>출력</MenuItem>
            </Menu>
          </Stack>
        </Stack>
        <Box aria-label="거래명세서 요약" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
          gap: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1, p: { xs: 2, sm: 2.5 }, bgcolor: 'action.hover' }}>
          <Box><Typography variant="caption" color="text.secondary">거래처</Typography>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{item.customerName || '-'}</Typography>
            <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
              <InfoItem label="명세일">{item.statementDt || '-'}</InfoItem>
              <InfoItem label="출하번호">{item.deliveryNo || '-'}</InfoItem>
            </Stack></Box>
          <Box sx={{ minWidth: 0, textAlign: { sm: 'right' } }}><Typography variant="caption" color="text.secondary">총 합계</Typography>
            <Typography variant="h5" sx={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{amount(item.totalAmt, amountRule)}</Typography></Box>
        </Box>
        <Box role="group" aria-label="거래명세서 기본정보" sx={{
          display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5,
        }}>
          <InfoGroup title="거래명세서 정보">
            <InfoItem label="공급자">{item.supplierName || '-'}</InfoItem>
            <InfoItem label="거래처코드">{item.customerCode || '-'}</InfoItem>
          </InfoGroup>
          <InfoGroup title="출하 정보">
            <InfoItem label="출하일자">{item.deliveryDt || '-'}</InfoItem>
            <InfoItem label="비고" wide>{item.remark || '-'}</InfoItem>
          </InfoGroup>
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
            <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>거래명세서 품목</Typography>
            <Chip size="small" variant="outlined" label={`${item.details.length}건`} />
          </Stack>
          <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
            <Table size="small" aria-label="거래명세서 품목 목록" sx={{ minWidth: 560,
              '& .MuiTableCell-head': { bgcolor: 'action.hover', color: 'text.secondary', fontWeight: 700, whiteSpace: 'nowrap' },
              '& .MuiTableBody-root .MuiTableRow-root:last-child .MuiTableCell-root': { borderBottom: 0 } }}>
              <TableHead><TableRow><TableCell align="center">행</TableCell><TableCell>품목코드</TableCell><TableCell>품목명</TableCell>
                <TableCell align="right">수량</TableCell><TableCell align="right">단가</TableCell><TableCell align="right">합계</TableCell>
                <TableCell align="center">상태</TableCell></TableRow></TableHead>
              <TableBody>{item.details.length ? item.details.map((row) => <TableRow key={row.salesStatementDetailId}
                sx={{ '&:nth-of-type(even)': { bgcolor: 'action.hover' } }}>
                <TableCell align="center">{row.lineNo}</TableCell>
                <TableCell><Typography variant="caption" color="text.secondary">{row.materialCode || '-'}</Typography></TableCell>
                <TableCell sx={{ minWidth: 120 }}><Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                  {row.materialName || '-'}</Typography></TableCell>
                <TableCell align="right">{amount(row.deliveryQty, quantityRule)}</TableCell>
                <TableCell align="right">{amount(row.unitPrice, priceRule)}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>{amount(row.totalAmt, lineRule)}</TableCell>
                <TableCell align="center"><SalesStatusBadge status={row.detailStatus} /></TableCell>
              </TableRow>) : <TableRow><TableCell colSpan={7} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                등록된 거래명세서 품목이 없습니다.
              </TableCell></TableRow>}</TableBody>
            </Table>
          </TableContainer>
        </Box>
        <OwnerCommentsSection ownerType="SALES_STATEMENT" ownerId={item.salesStatementId} renderContentPreview={renderGroupwareLinkPreview} onSettled={setSettledOwnerId} reloadKey={commentsReloadKey} />
      </Stack> : null}
    </PostDetailPanel>
    {item ? <CommonDialog open={historyOpen} onClose={() => setHistoryOpen(false)}
      title="변경 이력"
      actions={<Button onClick={() => setHistoryOpen(false)}>닫기</Button>} description={`명세번호: ${item.statementNo}`} size="lg" fullScreenOnMobile>
      <ChangeHistoryPanel docType="SALES_STATEMENT" docId={item.salesStatementId} />
    </CommonDialog> : null}
  </PageAreaOverlay>;
}
