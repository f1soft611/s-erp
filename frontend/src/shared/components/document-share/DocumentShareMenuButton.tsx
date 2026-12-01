import ShareIcon from '@mui/icons-material/Share';
import { Button, Menu, MenuItem } from '@mui/material';
import { useCallback, useRef, useState } from 'react';
import { ApiResponseError } from '../../services/apiErrors';
import { createShare, sendShareMail } from '../../services/documentShareApi';
import { MailShareDialog } from './MailShareDialog';
import { ShareLinkDialog } from './ShareLinkDialog';
import type { CreatedShare, MailSendOutcome } from './types';

export type DocumentShareMenuButtonProps = {
  docType: string;
  docRefId: number;
  /** 화면 표시용 제목. 공유 내용은 서버가 문서에서 직접 만든다. */
  docTitle: string;
  /** 서버로 보낼 표시 옵션(소수점 규칙 등). 공유가 처음 만들어질 때 한 번만 호출한다. */
  buildOptions?: () => unknown;
  defaultRecipient?: { name: string; email?: string };
};

type Mode = 'mail' | 'link' | null;

const isConflict = (cause: unknown) => cause instanceof ApiResponseError && cause.status === 409;

/**
 * 출력 미리보기에서 "메일로 보내기"/"공유하기"를 고르는 공통 버튼. 메일과 공유는 같은 링크·코드를 쓴다.
 * 문서당 유효한 공유는 하나라서, 이미 있으면 새로 만들지 않고 기존 공유를 취소하도록 안내한다.
 */
export function DocumentShareMenuButton({
  docType, docRefId, docTitle, buildOptions, defaultRecipient,
}: DocumentShareMenuButtonProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [share, setShare] = useState<CreatedShare | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const shareRef = useRef<CreatedShare | null>(null);
  const pendingRef = useRef<Promise<CreatedShare> | null>(null);

  const ensureShare = useCallback((): Promise<CreatedShare> => {
    if (shareRef.current) return Promise.resolve(shareRef.current);
    if (!pendingRef.current) {
      pendingRef.current = createShare({ docType, docRefId, options: buildOptions?.() })
        .then((created) => {
          shareRef.current = created;
          setShare(created);
          return created;
        })
        .finally(() => { pendingRef.current = null; });
    }
    return pendingRef.current;
  }, [docType, docRefId, buildOptions]);

  const openLink = async () => {
    setMode('link');
    setError('');
    setLoading(true);
    try {
      await ensureShare();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '공유를 만들지 못했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const sendMail = async (recipientName: string, recipientEmail: string): Promise<MailSendOutcome> => {
    let created: CreatedShare;
    try {
      created = await ensureShare();
    } catch (cause) {
      if (isConflict(cause)) {
        // 이미 공유 중이면 메일을 보내지 않고 기존 공유를 취소할 수 있는 창으로 옮긴다.
        setError((cause as Error).message);
        setMode('link');
        return { mailId: 0, statusCd: 'FAILED', failReason: (cause as Error).message };
      }
      throw cause;
    }
    try {
      return await sendShareMail(created.shareId, { recipientName, recipientEmail, code: created.code });
    } catch (cause) {
      if (cause instanceof ApiResponseError && cause.status === 410) {
        // 다른 탭에서 취소했거나 7일이 지난 공유를 기억하고 있었다. 버리고 다음 발송에서 새로 만든다.
        shareRef.current = null;
        setShare(null);
      }
      throw cause;
    }
  };

  const handleCanceled = (shareId: number) => {
    if (shareRef.current?.shareId === shareId) {
      shareRef.current = null;
      setShare(null);
    }
    setError('');
  };

  return (
    <>
      <Button startIcon={<ShareIcon />} onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu" aria-expanded={anchor ? 'true' : undefined}>공유</Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => { setAnchor(null); setMode('mail'); }}>메일로 보내기</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); void openLink(); }}>공유하기</MenuItem>
      </Menu>
      <MailShareDialog open={mode === 'mail'} onClose={() => setMode(null)} docTitle={docTitle}
        defaultRecipient={defaultRecipient} onSend={sendMail} />
      <ShareLinkDialog open={mode === 'link'} onClose={() => setMode(null)} docType={docType}
        docRefId={docRefId} docTitle={docTitle} share={share} loading={loading} error={error}
        onShareCanceled={handleCanceled} onCreate={() => void openLink()} />
    </>
  );
}
