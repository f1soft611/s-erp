import { Button } from '@mui/material';
import type { ComponentProps } from 'react';
import { CommonDialog } from '../CommonDialog';
import { ChangeHistoryPanel } from './ChangeHistoryPanel';

type Props = {
  open: boolean;
  onClose: () => void;
  /** 서버 `ChangeDoc` 이름(예: PURCHASE_ORDER) */
  docType: string;
  docId: number | null | undefined;
  /** 제목 아래에 보일 문서 설명(예: `발주번호: PO-…`) */
  description?: string;
  fetchPage?: ComponentProps<typeof ChangeHistoryPanel>['fetchPage'];
};

/** 문서별 변경 이력 대화상자. 상세 패널·그리드의 "이력보기"에서 공통으로 쓴다. */
export function ChangeHistoryDialog({ open, onClose, docType, docId, description, fetchPage }: Props) {
  if (docId === null || docId === undefined) return null;
  return (
    <CommonDialog open={open} onClose={onClose} title="변경 이력" actions={<Button onClick={onClose}>닫기</Button>} description={description} size="lg">
      <ChangeHistoryPanel docType={docType} docId={docId} fetchPage={fetchPage} />
    </CommonDialog>
  );
}
