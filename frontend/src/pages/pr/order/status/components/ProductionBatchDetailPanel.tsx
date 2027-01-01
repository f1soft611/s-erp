import {
  Button,
  Box, Chip, Divider, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { ChangeHistoryPanel } from '../../../../../shared/components/change-history/ChangeHistoryPanel';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { OwnerCommentsSection } from '../../../../../shared/components/feed/OwnerCommentsSection';
import { ProfileAvatar } from '../../../../../shared/components/ProfileAvatar';
import { useCopyProductionDocumentLink } from '../../../../../shared/hooks/useCopyProductionDocumentLink';
import type { ProductionBatchItem, ProductionMaterialSummary } from '../../create/types/productionOrder.types';
import { ProductionOrderActionsMenu } from './ProductionOrderActionsMenu';

type Props = {
  item: ProductionBatchItem | null;
  materialRows: ProductionMaterialSummary[];
  canEdit: boolean;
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

/** 배치(배합계획) 1건의 상세 조회 패널. 소요 원자재 표를 내장해 별도 다이얼로그 없이 전부 보여 준다. */
export function ProductionBatchDetailPanel({
  item, materialRows, canEdit, onClose, onView, onEdit,
}: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const copyLink = useCopyProductionDocumentLink();
  const writerName = item?.createdBy || '-';

  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel
        bordered
        title="배합계획 상세"
        subtitle={item ? `배치번호: ${item.batchNo}` : undefined}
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
                <Chip size="small" color={item.useAt === 'N' ? 'default' : 'success'} label={item.useAt === 'N' ? '취소됨' : '정상'} />
                <Divider orientation="vertical" flexItem />
                <ProductionOrderActionsMenu
                  ariaLabel="배합계획 더보기"
                  canEdit={canEdit}
                  onView={onView}
                  onEdit={onEdit}
                  onShare={() => { void copyLink('production-batch', item.productionBatchId); }}
                  onHistory={() => setHistoryOpen(true)}
                />
              </Stack>
            </Stack>

            <Box
              aria-label="배합계획 요약"
              sx={{
                display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
                alignItems: 'center', gap: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider',
                borderRadius: 1, p: { xs: 2, sm: 2.5 }, bgcolor: 'action.hover',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary" component="div">품군</Typography>
                <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {item.groupMaterialName} ({item.groupMaterialCode})
                </Typography>
                <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                  <InfoItem label="생산일자">{item.productionDt}</InfoItem>
                  <InfoItem label="배치순번">{item.batchSeq}</InfoItem>
                  <InfoItem label="납기일">{item.deliveryDt || '-'}</InfoItem>
                </Stack>
              </Box>
              <Box sx={{ minWidth: { sm: 150 }, textAlign: { sm: 'right' } }}>
                <Typography variant="caption" color="text.secondary" component="div">배치수량</Typography>
                <Typography variant="h5" component="div" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                  {formatQty(item.batchQty)}{item.qtyUnit ?? ''}
                </Typography>
              </Box>
            </Box>

            <Box aria-label="배합계획 기본정보" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
              <InfoGroup title="연결 정보">
                <InfoItem label="연결포장계획수">{item.packageCount}건</InfoItem>
                <InfoItem label="단위">{item.unit || '-'}</InfoItem>
                <InfoItem label="비고" wide>{item.remark || '-'}</InfoItem>
              </InfoGroup>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>소요 원자재</Typography>
                <Chip size="small" variant="outlined" label={`${materialRows.length}건`} />
              </Stack>
              <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
                <Table size="small" aria-label="소요 원자재 목록" sx={{ minWidth: 480 }}>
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
                          연결된 소요 원자재가 없습니다.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>

            <OwnerCommentsSection ownerType="PRODUCTION_BATCH" ownerId={item.productionBatchId} />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <CommonDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          title="변경 이력"
          actions={<Button onClick={() => setHistoryOpen(false)}>닫기</Button>}
          description={`배치번호: ${item.batchNo}`}
          size="lg"
        >
          <ChangeHistoryPanel docType="PRODUCTION_BATCH" docId={item.productionBatchId} />
        </CommonDialog>
      ) : null}
    </PageAreaOverlay>
  );
}
