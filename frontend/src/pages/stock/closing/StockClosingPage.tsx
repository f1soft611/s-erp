import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { Alert, Box, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FormDateField } from '../../../shared/components/FormDateField';
import { PageHeader } from '../../../shared/components/PageHeader';
import { PageLoadBoundary } from '../../../shared/components/PageLoadBoundary';
import { PageMessageSlot } from '../../../shared/components/PageMessageSlot';
import type { PermissionActionGroupDefinition } from '../../../shared/components/PermissionGroup';
import { useNotification } from '../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../shared/hooks/useCommonConfirmDialog';
import { usePageMessages } from '../../../shared/hooks/usePageMessages';
import { getSystemDate } from '../../../shared/services/systemDateService';
import type { MenuPermission, ModuleItem, PageContent } from '../../../shared/types/dashboard';
import { StockClosingHistoryTable } from './components/StockClosingHistoryTable';
import { useStockClosing } from './hooks/useStockClosing';
import {
  STOCK_CLOSING_INPUT_LABELS,
  STOCK_CLOSING_TYPE_LABELS,
  computeClosingDate,
  releaseStockClosing,
  saveStockClosing,
} from './services/stockClosing.service';

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
};

const YEAR_SPAN = 10;

/**
 * 재고입출마감. 정책(STOCK_CLOSING_TYPE)의 마감 기준에 맞는 값(일·월·년)을 지정하면
 * 그 마감일(포함) 이전의 입출고 등록·수정·취소가 서버에서 거부된다. 화면은 재고를 계산하지 않는다.
 */
export function StockClosingPage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
}: Props) {
  const { initialLoad, state, reload } = useStockClosing();
  const { confirm, dialog } = useCommonConfirmDialog();
  const { showSuccess } = useNotification();
  const { error, setError, clearMessages } = usePageMessages();
  const [value, setValue] = useState('');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [serverToday, setServerToday] = useState('');

  const closingType = state.closingType;
  const canCreate = Boolean(selectedMenuPermissions?.create);
  const canDelete = Boolean(selectedMenuPermissions?.delete);

  useEffect(() => {
    let cancelled = false;
    void getSystemDate()
      .then((today) => {
        if (!cancelled) setServerToday(today);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // 마감 기준이 바뀐 상태로 열리면 이전 형식의 입력이 남지 않게 비운다.
  const [shownType, setShownType] = useState(closingType);
  if (shownType !== closingType) {
    setShownType(closingType);
    setValue('');
  }

  const closingDt = useMemo(() => computeClosingDate(closingType, value), [closingType, value]);
  const futureWarning = closingDt !== null && serverToday !== '' && closingDt > serverToday;
  const yearOptions = useMemo(() => {
    const base = serverToday ? Number(serverToday.slice(0, 4)) : new Date().getFullYear();
    return Array.from({ length: YEAR_SPAN + 2 }, (_, index) => String(base + 1 - index));
  }, [serverToday]);

  const runBusy = useCallback(async (action: () => Promise<void>, failMessage: string) => {
    setBusy(true);
    clearMessages();
    try {
      await action();
      return true;
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : failMessage);
      return false;
    } finally {
      setBusy(false);
    }
  }, [clearMessages, setError]);

  const handleClose = useCallback(async () => {
    if (closingDt === null) {
      clearMessages();
      setError(`${STOCK_CLOSING_INPUT_LABELS[closingType]}을(를) 올바르게 입력해 주세요.`);
      return;
    }
    const confirmed = await confirm({
      title: '재고마감',
      description: `${closingDt}(포함) 이전의 입출고 등록·수정·취소가 모두 제한됩니다. 마감하시겠습니까?`,
      confirmLabel: '마감',
    });
    if (!confirmed) return;
    const done = await runBusy(() => saveStockClosing(value, remark), '재고마감을 지정하지 못했습니다.');
    if (!done) return;
    showSuccess(`재고마감을 지정했습니다. 제한 기준일: ${closingDt}`);
    setValue('');
    setRemark('');
    reload();
  }, [clearMessages, closingDt, closingType, confirm, reload, remark, runBusy, setError, showSuccess, value]);

  const handleRelease = useCallback(async () => {
    const confirmed = await confirm({
      title: '재고마감 해제',
      description: '재고마감을 해제하면 마감 기간의 입출고 제한이 풀립니다. 해제하시겠습니까?',
      confirmLabel: '해제',
    });
    if (!confirmed) return;
    const done = await runBusy(() => releaseStockClosing(), '재고마감을 해제하지 못했습니다.');
    if (!done) return;
    showSuccess('재고마감을 해제했습니다.');
    reload();
  }, [confirm, reload, runBusy, showSuccess]);

  const actions = useMemo<PermissionActionGroupDefinition[]>(() => [
    {
      key: 'write',
      actions: [
        {
          label: '마감',
          icon: LockOutlinedIcon,
          saving: busy,
          visible: canCreate,
          disabled: busy || initialLoad.loading || closingDt === null,
          onClick: () => void handleClose(),
        },
        {
          label: '마감 해제',
          icon: LockOpenOutlinedIcon,
          visible: canDelete,
          disabled: busy || initialLoad.loading || state.current === null,
          onClick: () => void handleRelease(),
        },
      ],
    },
  ], [busy, canCreate, canDelete, closingDt, handleClose, handleRelease, initialLoad.loading, state.current]);

  const inputLabel = STOCK_CLOSING_INPUT_LABELS[closingType];
  const inputDisabled = busy || !canCreate;

  return (
    <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
      <PageHeader
        breadcrumbItems={breadcrumbItems.length ? breadcrumbItems : [selectedModule.name, currentMenuName]}
        description={content.description}
        actionGroups={actions}
      />
      <PageLoadBoundary {...initialLoad} label="재고입출마감" onRetry={reload}>
        <Box
          role="region"
          aria-label="재고입출마감 내용"
          aria-busy={busy}
          sx={{ display: 'flex', flex: 1, flexDirection: 'column', gap: 2, minHeight: 0, overflowY: 'auto', px: 2, pt: 2, pb: 2 }}
        >
          <PageMessageSlot>
            {error ? <Alert severity="error" role="alert">{error}</Alert> : null}
            {futureWarning ? (
              <Alert severity="warning">오늘({serverToday}) 이후 일자까지 마감하면 오늘 이후의 입출고도 제한됩니다.</Alert>
            ) : null}
          </PageMessageSlot>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
              마감정보
            </Typography>
            <Box sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
              columnGap: 2,
              rowGap: 1,
              '& > .MuiFormControl-root': { m: 0 },
              '& > .MuiStack-root': { mt: 0 },
            }}>
              <TextField
                label="마감 기준(정책)"
                size="small"
                margin="none"
                value={STOCK_CLOSING_TYPE_LABELS[closingType]}
                slotProps={{ input: { readOnly: true } }}
              />
              <TextField
                label="현재 마감일"
                size="small"
                margin="none"
                value={state.current?.closingDt ? `${state.current.closingDt} (포함 이전 제한)` : '마감 없음'}
                slotProps={{ input: { readOnly: true } }}
              />
              {closingType === 'day' ? (
                <FormDateField label={inputLabel} value={value} onChange={setValue} disabled={inputDisabled} required={false} />
              ) : null}
              {closingType === 'month' ? (
                <TextField
                  type="month"
                  label={inputLabel}
                  size="small"
                  value={value}
                  disabled={inputDisabled}
                  onChange={(event) => setValue(event.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              ) : null}
              {closingType === 'year' ? (
                <TextField
                  select
                  label={inputLabel}
                  size="small"
                  value={value}
                  disabled={inputDisabled}
                  onChange={(event) => setValue(event.target.value)}
                >
                  {yearOptions.map((year) => (
                    <MenuItem key={year} value={year}>{`${year}년`}</MenuItem>
                  ))}
                </TextField>
              ) : null}
              <TextField
                label="비고"
                size="small"
                multiline
                minRows={2}
                value={remark}
                disabled={inputDisabled}
                onChange={(event) => setRemark(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 500 } }}
                sx={{ gridColumn: '1 / -1' }}
              />
            </Box>

            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }} data-testid="stock-closing-preview">
              {closingDt ? `제한 기준일: ${closingDt} (포함 이전의 입출고 제한)` : `${inputLabel}을(를) 입력하면 제한 기준일이 표시됩니다.`}
            </Typography>
          </Paper>

          <Paper
            variant="outlined"
            sx={{ display: 'flex', flex: '1 1 0%', flexDirection: 'column', minHeight: 320, minWidth: 0, overflow: 'hidden' }}
          >
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700, p: 2, pb: 1 }}>
              마감이력 내역
            </Typography>
            <StockClosingHistoryTable rows={state.history} />
          </Paper>
        </Box>
      </PageLoadBoundary>
      {dialog}
    </Box>
  );
}
