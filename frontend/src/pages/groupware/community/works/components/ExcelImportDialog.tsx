import { useEffect, useRef, useState } from 'react';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { downloadWorksTemplate, readWorksWorkbook } from '../data/worksExcel';
import type { WorksApp, WorksImportRow } from '../types/works.types';

type Props = {
  open: boolean;
  /** 양식을 만들 이름과 열. 방 표도 같은 창을 쓴다. */
  app: Pick<WorksApp, 'name' | 'columns'> | null;
  onClose: () => void;
  onImport: (rows: WorksImportRow[]) => Promise<unknown>;
};

const messageOf = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

export function ExcelImportDialog({ open, app, onClose, onImport }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<WorksImportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRows([]);
    setFileName('');
    setError(null);
    setBusy(false);
  }, [open]);

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(messageOf(reason, fallback));
    } finally {
      setBusy(false);
    }
  };

  const pick = (file?: File) => {
    if (!file) return;
    setRows([]);
    setFileName(file.name);
    void run(async () => setRows(await readWorksWorkbook(file)), '엑셀 파일을 읽지 못했습니다.');
  };

  return (
    <CommonDialog
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="엑셀 올리기"
      description="올린 행은 모두 새 행으로 등록합니다. 한 행이라도 틀리면 아무것도 등록하지 않습니다."
      size="sm"
      actions={
        <>
          <Button
            variant="contained"
            disabled={busy || rows.length === 0}
            onClick={() => void run(async () => {
              await onImport(rows);
              onClose();
            }, '행을 등록하지 못했습니다.')}
          >
            {rows.length ? `${rows.length}행 등록` : '등록'}
          </Button>
          <Button disabled={busy} onClick={onClose}>취소</Button>
        </>
      }
    >
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            disabled={busy || !app}
            onClick={() => app && void run(() => downloadWorksTemplate(app.name, app.columns), '양식을 만들지 못했습니다.')}
          >
            양식 내려받기
          </Button>
          <Button variant="outlined" startIcon={<UploadFileOutlined />} disabled={busy} onClick={() => input.current?.click()}>
            .xlsx 파일 선택
          </Button>
          <input
            ref={input}
            hidden
            type="file"
            accept=".xlsx"
            aria-label="엑셀 파일 선택"
            onChange={(event) => {
              pick(event.target.files?.[0]);
              // 같은 파일을 고쳐 다시 고를 수 있게 비운다.
              event.target.value = '';
            }}
          />
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {fileName ? `${fileName}${rows.length ? ` · ${rows.length}행` : ''}` : '최대 500행. 사용자는 사번 또는 이름으로 입력합니다.'}
        </Typography>
        {error ? <Alert severity="error" sx={{ whiteSpace: 'pre-line' }}>{error}</Alert> : null}
      </Stack>
    </CommonDialog>
  );
}
