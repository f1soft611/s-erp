import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material';
import { PostDetailPanel } from '../../../../../shared/components/feed/PostDetailPanel';
import { OwnerCommentsSection } from '../../../../../shared/components/feed/OwnerCommentsSection';
import { PageAreaOverlay } from '../../../../../shared/components/view-mode/PageAreaOverlay';
import { ChangeHistoryPanel } from '../../../../../shared/components/change-history/ChangeHistoryPanel';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import {
  findLatestWorkStandardByMaterial,
  getWorkStandard,
  getWorkStandardGroupSource,
} from '../../services/workStandard.service';
import { hasNewerGroupRevision, ITEM_KIND_LABELS } from '../../services/workStandardRules';
import type { WorkStandardGroupSource, WorkStandardItem } from '../../types/workStandard.types';
import { WorkStandardFormulaOverview } from './WorkStandardFormulaOverview';
import { WorkStandardProcessFlow } from './WorkStandardProcessFlow';

type Props = {
  workStandardId: number;
  /** 저장·삭제 후 상세를 다시 읽기 위한 값 */
  refreshToken: number;
  canEdit: boolean;
  canCopy: boolean;
  canDelete: boolean;
  onClose: () => void;
  onView: () => void;
  onEdit: () => void;
  onCopy: () => void;
  /** 최신 Revision의 버전 갱신 창을 연다. */
  onRevise: () => void;
  onDelete: (item: WorkStandardItem) => void;
};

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

export function WorkStandardStatusDetailPanel({
  workStandardId,
  refreshToken,
  canEdit,
  canCopy,
  canDelete,
  onClose,
  onView,
  onEdit,
  onCopy,
  onRevise,
  onDelete,
}: Props) {
  const [item, setItem] = useState<WorkStandardItem | null>(null);
  const [groupSource, setGroupSource] = useState<WorkStandardGroupSource | null>(null);
  const [isLatest, setIsLatest] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const loaded = await getWorkStandard(workStandardId);
        const [source, latest] = await Promise.all([
          loaded.itemKind === 'child' && loaded.groupMaterialId !== null
            ? getWorkStandardGroupSource(loaded.groupMaterialId, loaded.groupRevision)
            : Promise.resolve(null),
          loaded.materialId !== null ? findLatestWorkStandardByMaterial(loaded.materialId) : Promise.resolve(null),
        ]);
        if (!active) return;
        setItem(loaded);
        setGroupSource(source);
        setIsLatest(latest === null || latest.workStandardId === loaded.workStandardId);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : '작업표준서를 불러오지 못했습니다.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshToken, workStandardId]);

  const isChild = item?.itemKind === 'child';
  const processCount = (item?.processRows.length ?? 0) + (isChild ? (groupSource?.processRows.length ?? 0) : 0);
  const formulaCount = isChild ? (groupSource?.formulaRows.length ?? 0) : (item?.formulaRows.length ?? 0);
  const groupNewer = isChild && hasNewerGroupRevision(item?.groupRevision ?? null, groupSource?.latestRevision ?? 0);
  const editDisabledReason = isLatest ? undefined : '이전 Revision은 수정할 수 없습니다.';

  return (
    <PageAreaOverlay onClose={onClose}>
      <PostDetailPanel
        title="작업표준서 상세"
        subtitle={item ? `작업표준서 번호: ${item.workStandardNo} (Rev ${item.revision})` : undefined}
        onClose={onClose}
        isLoading={loading && item === null}
        loadingLabel="작업표준서 상세를 불러오는 중입니다."
      >
        {error ? <Alert severity="error">{error}</Alert> : null}
        {item ? (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip size="small" color="primary" label={ITEM_KIND_LABELS[item.itemKind]} />
              <Chip size="small" label={`Rev ${item.revision}`} />
              {isLatest ? null : <Chip size="small" color="default" label="이전 Revision" />}
              {groupNewer ? <Chip size="small" color="warning" label="품군 새 Revision 있음" /> : null}
            </Stack>

            <Box
              aria-label="작업표준서 요약"
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: { xs: 2, sm: 2.5 },
                bgcolor: 'action.hover',
              }}
            >
              <Typography variant="caption" color="text.secondary" component="div">
                품목
              </Typography>
              <Typography variant="h6" component="div" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                {item.materialName}
              </Typography>
              <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                <InfoItem label="품목코드">{item.materialCode}</InfoItem>
                <InfoItem label="적용기간">
                  {item.applyStartDt} ~ {item.applyEndDt}
                </InfoItem>
              </Stack>
              {isChild && groupSource ? (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  상위 품군: {groupSource.materialName} (Rev {groupSource.revision})
                </Typography>
              ) : null}
            </Box>

            <Box
              role="group"
              aria-label="작업표준서 기본정보"
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: { xs: 1.5, sm: 2 },
              }}
            >
              <InfoItem label="관리번호">{item.managementNo || '-'}</InfoItem>
              <InfoItem label="변경구분">{item.changeType || '-'}</InfoItem>
              <InfoItem label="변경사유">{item.changeReason || '-'}</InfoItem>
              <InfoItem label="제정일자">{item.establishedDt || '-'}</InfoItem>
              <InfoItem label="개정일자">{item.revisedDt || '-'}</InfoItem>
              <InfoItem label="생산책임자">{item.productionManager || '-'}</InfoItem>
              <InfoItem label="담당연구원">{item.researcher || '-'}</InfoItem>
              <InfoItem label="영업담당자">{item.salesManager || '-'}</InfoItem>
              <InfoItem label="등록">{`${item.createdBy} ${item.createdAt}`}</InfoItem>
            </Box>

            <Box
              role="group"
              aria-label="작업표준서 구성"
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                p: { xs: 1.5, sm: 2 },
              }}
            >
              <InfoItem label="공정절차">{processCount}건</InfoItem>
              <InfoItem label="배합비">{formulaCount}건{isChild ? ' (품군)' : ''}</InfoItem>
              <InfoItem label="부재료">{item.subMaterialRows.length}건</InfoItem>
              <InfoItem label="셋트제품">{item.setProductRows.length}건</InfoItem>
            </Box>

            <Box component="section" aria-label="공정절차 보기">
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                공정절차{isChild ? ' (품군 + 품규)' : ''}
              </Typography>
              <WorkStandardProcessFlow rows={isChild ? [...(groupSource?.processRows ?? []), ...item.processRows] : item.processRows} />
            </Box>

            <Box component="section" aria-label="배합비 보기">
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                배합비{isChild ? ' (품군)' : ''}
              </Typography>
              <WorkStandardFormulaOverview rows={isChild ? (groupSource?.formulaRows ?? []) : item.formulaRows} />
            </Box>

            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <Button variant="outlined" onClick={() => setHistoryOpen(true)}>
                이력보기
              </Button>
              <Button variant="outlined" onClick={onView}>
                자세히보기
              </Button>
              {canCopy ? (
                <Button variant="outlined" onClick={onCopy}>
                  복사
                </Button>
              ) : null}
              {canEdit ? (
                <Button variant="outlined" onClick={onEdit} disabled={!isLatest} title={editDisabledReason}>
                  수정
                </Button>
              ) : null}
              {canEdit ? (
                <Button variant="outlined" onClick={onRevise} disabled={!isLatest} title={editDisabledReason}>
                  버전 갱신
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => onDelete(item)}
                  disabled={!isLatest}
                  title={editDisabledReason}
                >
                  삭제
                </Button>
              ) : null}
            </Stack>
            <OwnerCommentsSection ownerType="WORK_STANDARD" ownerId={item.workStandardId} reloadKey={refreshToken} />
          </Stack>
        ) : null}
      </PostDetailPanel>
      {item ? (
        <CommonDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          title="변경 이력"
          description={`작업표준서 번호: ${item.workStandardNo}`}
          size="lg"
          fullScreenOnMobile
        >
          <ChangeHistoryPanel docType="WORK_STANDARD" docId={item.workStandardId} />
        </CommonDialog>
      ) : null}
    </PageAreaOverlay>
  );
}
