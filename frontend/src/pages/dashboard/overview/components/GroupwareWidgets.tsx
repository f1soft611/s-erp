import { Box, Button, Chip, Stack, Typography, alpha } from '@mui/material';
import ArrowOutwardRounded from '@mui/icons-material/ArrowOutwardRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import EditNoteRounded from '@mui/icons-material/EditNoteRounded';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import { useNavigate } from 'react-router-dom';
import { getApprovalStatusPresentation } from '../../../groupware/documents/write/data/documentPresentation';
import type { DashboardOverview } from '../types/overview';
import type { WidgetKey } from '../data/widgetCatalog';
import { MetricCard, OverviewEmpty, OverviewError, OverviewListRow, OverviewPanel } from './OverviewWidgets';

type Props = {
  widgetKey: WidgetKey;
  overview: DashboardOverview;
  onOpenDocument: (id: number) => void;
  onRetry: () => void;
};

export function GroupwareWidget({ widgetKey, overview, onOpenDocument, onRetry }: Props) {
  const navigate = useNavigate();
  const { approval } = overview;
  const approvalPath = overview.approvalPath ?? '/groupware/doc/read';
  const openScope = (scope: 'MY_PENDING' | 'DRAFT' | 'REVISION_REQUESTED') =>
    navigate(`${approvalPath}?${new URLSearchParams({ dashboardScope: scope })}`);

  if (widgetKey === 'gw.notice') {
    return (
      <OverviewPanel focus title="최근 공지" caption="상단 고정 공지 우선 · 최근 등록 순"
        icon={<NotificationsNoneRounded fontSize="small" />}
        footer={<><Typography>최근 공지 최대 5건</Typography><Button size="small" onClick={() => navigate('/groupware/community/notice')}>공지 전체 보기 <ArrowOutwardRounded sx={{ ml: 0.5, fontSize: 14 }} /></Button></>}>
        {overview.noticeStatus === 'error' ? <OverviewError label="최근 공지" onRetry={onRetry} />
          : overview.notices.length === 0 ? <OverviewEmpty>등록된 공지가 없습니다.</OverviewEmpty> : (
            <Stack spacing={1}>
              {overview.notices.map((item) => (
                <OverviewListRow key={item.postId} notice pinned={item.isPinned === 'Y'}
                  onClick={() => navigate('/groupware/community/notice', { state: { shortLinkDetail: { contentType: 'NOTICE', contentId: item.postId, paramName: 'dashboardPostId' } } })}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {item.isPinned === 'Y' && <Chip size="small" icon={<PushPinOutlined />} label="고정 공지" sx={(theme) => ({
                      height: 22, mb: 0.9, borderRadius: 1, fontSize: '0.65rem', fontWeight: 700,
                      color: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.1),
                      '& .MuiChip-icon': { fontSize: 13, color: 'inherit' },
                    })} />}
                    <Typography sx={{ fontSize: '0.83rem', fontWeight: 650, overflowWrap: 'anywhere' }}>{item.title}</Typography>
                    <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary', mt: 0.65 }}>{item.createdAt.slice(0, 10)}</Typography>
                  </Box>
                </OverviewListRow>
              ))}
            </Stack>
          )}
      </OverviewPanel>
    );
  }

  // 결재 조회에 실패하면 화면 상단에서 한 번만 알리고 위젯은 빈 안내를 보인다.
  if (!approval) {
    return (
      <OverviewPanel title="결재 업무" icon={<AssignmentOutlined fontSize="small" />}>
        <OverviewEmpty>결재 데이터를 표시할 수 없습니다.</OverviewEmpty>
      </OverviewPanel>
    );
  }

  if (widgetKey === 'gw.pending') {
    return <MetricCard label="내가 처리할 결재" value={approval.actionRequiredCount} unit="건" hint="내 결재 순서에 도착한 문서"
      icon={<TaskAltRounded fontSize="small" />} onClick={() => openScope('MY_PENDING')} />;
  }
  if (widgetKey === 'gw.draft') {
    return <MetricCard label="내 임시저장" value={approval.draftCount} unit="건" hint="이어서 작성할 기안 문서"
      tone="success" icon={<EditNoteRounded fontSize="small" />} onClick={() => openScope('DRAFT')} />;
  }
  if (widgetKey === 'gw.revision') {
    return <MetricCard label="내 보완 필요" value={approval.revisionRequestedCount} unit="건" hint="내가 기안한 보완요청 문서"
      tone="warning" icon={<RateReviewOutlined fontSize="small" />} onClick={() => openScope('REVISION_REQUESTED')} />;
  }
  if (widgetKey === 'gw.todo') {
    return (
      <OverviewPanel focus title="지금 결재할 업무" caption="결재 대기 및 보완요청 · 최근 변경 순"
        icon={<AssignmentOutlined fontSize="small" />}
        footer={<><Typography>내 처리·보완 업무</Typography><Button size="small" onClick={() => navigate(approvalPath)}>문서 업무 보기 <ArrowOutwardRounded sx={{ ml: 0.5, fontSize: 14 }} /></Button></>}>
        {approval.notices.length === 0 ? <OverviewEmpty>처리할 업무가 없습니다.</OverviewEmpty> : (
          <Stack spacing={1}>
            {approval.notices.map((item) => (
              <OverviewListRow key={item.electronicApprovalId} onClick={() => onOpenDocument(item.electronicApprovalId)}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Chip size="small"
                    label={item.noticeType === 'REVISION_REQUESTED' ? '보완요청' : '결재대기'}
                    color={getApprovalStatusPresentation(item.noticeType === 'REVISION_REQUESTED' ? 'REVISION_REQUESTED' : 'PENDING').color}
                    sx={{ mb: 0.9, fontSize: '0.65rem', height: 22, borderRadius: 1, fontWeight: 700 }} />
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 650, overflowWrap: 'anywhere' }}>{item.title}</Typography>
                </Box>
              </OverviewListRow>
            ))}
          </Stack>
        )}
      </OverviewPanel>
    );
  }

  const reference = widgetKey === 'gw.reference';
  const items = reference ? approval.referenceConfirmationItems : approval.finalConfirmationItems;
  const count = reference ? approval.referenceConfirmationRequiredCount : approval.finalConfirmationRequiredCount;
  return (
    <OverviewPanel focus title={reference ? '내가 확인할 문서' : '내가 최종 확인할 문서'}
      caption={reference ? '참조자로 지정된 문서 중 아직 확인하지 않은 문서' : '최종 승인 또는 반려된 문서 중 아직 확인하지 않은 문서'}
      icon={reference ? <AssignmentOutlined fontSize="small" /> : <TaskAltRounded fontSize="small" />}
      action={<Chip size="small" label={`${count.toLocaleString('ko-KR')}건`} />}>
      {items.length === 0
        ? <OverviewEmpty>{reference ? '확인할 문서가 없습니다.' : '최종 확인할 문서가 없습니다.'}</OverviewEmpty>
        : (
          <Stack spacing={1}>
            {items.map((item) => (
              <OverviewListRow key={item.electronicApprovalId}
                label={`${reference ? '참조 확인' : '최종확인'} 문서 ${item.title}`}
                onClick={() => onOpenDocument(item.electronicApprovalId)}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.85rem', fontWeight: 650, overflowWrap: 'anywhere' }}>{item.title}</Typography>
                </Box>
              </OverviewListRow>
            ))}
          </Stack>
        )}
    </OverviewPanel>
  );
}
