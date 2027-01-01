import {
  Button,
  Box, Chip, Divider, Link, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { ChangeHistoryPanel } from '../../../../../shared/components/change-history/ChangeHistoryPanel';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { OwnerCommentsSection } from '../../../../../shared/components/feed/OwnerCommentsSection';
import { ProfileAvatar } from '../../../../../shared/components/ProfileAvatar';
import { useCopyProductionDocumentLink } from '../../../../../shared/hooks/useCopyProductionDocumentLink';
import type { ModuleItem } from '../../../../dashboard/types/dashboard';
import { WorkStandardEditorDialog } from '../../../../co/work-standard/status/components/WorkStandardEditorDialog';
import type { ProductionMaterialSummary, ProductionPackageItem } from '../../create/types/productionOrder.types';
import { ProductionOrderActionsMenu } from './ProductionOrderActionsMenu';

type Props = {
  item: ProductionPackageItem | null;
  materialRows: ProductionMaterialSummary[];
  canEdit: boolean;
  selectedModule: ModuleItem;
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
};

function InfoItem({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <Box sx={{ minWidth: 0, gridColumn: wide ? '1 / -1' : undefined }}>
      <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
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
        minWidth: 0, border: '1px solid', borderColor: 'divider', borderRadius: 1,
        p: { xs: 1.5, sm: 2 }, bgcolor: 'background.paper',
      }}
    >
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>{title}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>{children}</Box>
    </Box>
  );
}

function formatQty(value: number | null | undefined): string {
  if (value === null || value === undefined) return '-';
  return Number(value).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
}

/** 포장계획 1건의 상세 조회 패널. 소요 포장재 표를 내장해 별도 다이얼로그 없이 전부 보여 준다. */
export function ProductionPackageDetailPanel({
  item, materialRows, canEdit, selectedModule, onClose, onView, onEdit,
}: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [workStandardViewId, setWorkStandardViewId] = useState<number | null>(null);
  const copyLink = useCopyProductionDocumentLink();
  const writerName = item?.createdBy || '-';

  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel
        bordered
        title="포장계획 상세"
        subtitle={item ? `포장계획번호: ${item.packageNo}` : undefined}
        onClose={onClose}
      >
        {item ? (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack
              direction="row" spacing={1.5}
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1, minWidth: 0 }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0, flex: '1 1 220px' }}>
                <ProfileAvatar name={writerName} fallback={writerName.slice(0, 1)} sx={{ width: 40, height: 40, flexShrink: 0 }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{writerName}</Typography>
                  <Typography variant="caption" color="text.secondary">작성자 · 등록 {item.createdAt ?? '-'}</Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip
                  size="small"
                  color={item.useAt === 'N' ? 'default' : item.cancelAt === 'Y' ? 'warning' : 'success'}
                  label={item.useAt === 'N' ? '취소됨' : item.cancelAt === 'Y' ? '취소표시' : '정상'}
                />
                <Divider orientation="vertical" flexItem />
                <ProductionOrderActionsMenu
                  ariaLabel="포장계획 더보기"
                  canEdit={canEdit}
                  onView={onView}
                  onEdit={onEdit}
                  onShare={() => { void copyLink('production-package', item.productionPackageId); }}
                  onHistory={() => setHistoryOpen(true)}
                />
              </Stack>
            </Stack>

            <Box
              aria-label="포장계획 요약"
              sx={{
                display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
                alignItems: 'center', gap: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider',
                borderRadius: 1, p: { xs: 2, sm: 2.5 }, bgcolor: 'action.hover',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" component="div">품목</Typography>
                <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {item.materialName} ({item.materialCode})
                </Typography>
                <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                  <InfoItem label="규격">{item.materialSpec || '-'}</InfoItem>
                  <InfoItem label="생산일자">{item.productionDt}</InfoItem>
                  <InfoItem label="납기일">{item.deliveryDt || '-'}</InfoItem>
                </Stack>
              </Box>
              <Box sx={{ minWidth: { sm: 150 }, textAlign: { sm: 'right' } }}>
                <Typography variant="caption" color="text.secondary" component="div">생산량</Typography>
                <Typography variant="h5" component="div" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                  {formatQty(item.qtyEa)}{item.unit ?? 'EA'}
                </Typography>
              </Box>
            </Box>

            <Box
              aria-label="포장계획 기본정보"
              sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}
            >
              <InfoGroup title="출처 정보">
                <InfoItem label="출처">{item.sourceType === 'SALES_ORDER' ? '수주참조' : '직접선택'}</InfoItem>
                <InfoItem label="수주번호">{item.orderNo || '-'}</InfoItem>
                <InfoItem label="거래처">{item.customerName || '-'}</InfoItem>
                <InfoItem label="작업표준서번호">
                  {item.workStandardId && item.workStandardNo ? (
                    <Link
                      component="button"
                      type="button"
                      underline="hover"
                      aria-label={`${item.workStandardNo} 작업표준서 보기`}
                      onClick={() => setWorkStandardViewId(item.workStandardId as number)}
                    >
                      {item.workStandardNo}
                    </Link>
                  ) : (item.workStandardNo ?? '-')}
                </InfoItem>
              </InfoGroup>
              <InfoGroup title="생산 정보">
                <InfoItem label="품군">{item.groupMaterialName || '-'}</InfoItem>
                <InfoItem label="연결배치수">{item.batchCount}건</InfoItem>
                <InfoItem label="외주발주">{item.outsourcedAt === 'Y' ? '예' : '아니오'}</InfoItem>
                <InfoItem label="비고" wide>{item.remark || '-'}</InfoItem>
              </InfoGroup>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>소요 포장재</Typography>
                <Chip size="small" variant="outlined" label={`${materialRows.length}건`} />
              </Stack>
              <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
                <Table size="small" aria-label="소요 포장재 목록" sx={{ minWidth: 480 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>품번</TableCell>
                      <TableCell>품목명</TableCell>
                      <TableCell>규격</TableCell>
                      <TableCell align="right">계획소요량</TableCell>
                      <TableCell align="center">단위</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {materialRows.length ? materialRows.map((row) => (
                      <TableRow key={row.rowId}>
                        <TableCell>{row.materialCode}</TableCell>
                        <TableCell sx={{ minWidth: 120 }}>{row.materialName}</TableCell>
                        <TableCell>{row.materialSpec || '-'}</TableCell>
                        <TableCell align="right">{formatQty(row.plannedQty)}</TableCell>
                        <TableCell align="center">{row.unit || '-'}</TableCell>
                      </TableRow>
                    )) : (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                          연결된 소요 포장재가 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>

            <OwnerCommentsSection ownerType="PRODUCTION_PACKAGE" ownerId={item.productionPackageId} />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <CommonDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          title="변경 이력"
          actions={<Button onClick={() => setHistoryOpen(false)}>닫기</Button>}
          description={`포장계획번호: ${item.packageNo}`}
          size="lg"
        >
          <ChangeHistoryPanel docType="PRODUCTION_PACKAGE" docId={item.productionPackageId} />
        </CommonDialog>
      ) : null}
      <WorkStandardEditorDialog
        mode={workStandardViewId !== null ? 'view' : null}
        workStandardId={workStandardViewId}
        selectedModule={selectedModule}
        onClose={() => setWorkStandardViewId(null)}
        onRequestCopy={() => {}}
        onRequestRevise={() => {}}
        onSaved={() => {}}
        onRevised={() => {}}
        onDeleted={() => {}}
      />
    </PageAreaOverlay>
  );
}
