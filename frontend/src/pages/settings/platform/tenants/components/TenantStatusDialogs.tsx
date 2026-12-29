import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { CREATE_STEPS, DB_STATUS_LABELS } from '../data/tenantData';
import { migrateTenant } from '../services/tenant.service';
import { ApiResponseError } from '../../../../../shared/services/apiErrors';
import type { TenantRow } from '../types/tenant.types';

const rowSx = { display: 'flex', justifyContent: 'space-between', gap: 2, py: 1, borderBottom: 1, borderColor: 'divider' } as const;

type DetailProps = { tenant: TenantRow; canRetry: boolean; onRetry: () => void; onClose: () => void };

/** 상세: 정상 DB는 정보, 끝나지 않은 DB는 단계별 결과와 다시 시도를 보여 준다. */
export function TenantDetailDialog({ tenant, canRetry, onRetry, onClose }: DetailProps) {
  const unfinished = tenant.dbStatus === 'FAILED' || tenant.dbStatus === 'CREATING';
  const failedAt = CREATE_STEPS.findIndex((step) => step.code === tenant.failedStep);
  const stepState = (index: number) => {
    if (failedAt < 0) return '-';
    if (index === failedAt) return '실패';
    return index < failedAt ? '완료' : '대기';
  };
  return (
    <CommonDialog
      open
      onClose={onClose}
      title={unfinished ? 'DB 생성 내역' : '테넌트 상세'}
      description={`${tenant.tenantName} (${tenant.tenantCode})`}
      size="xs"
      fullScreenOnMobile
      actions={(
        <>
          {unfinished ? <Button variant="contained" disabled={!canRetry} onClick={onRetry}>다시 시도</Button> : null}
          <Button onClick={onClose}>닫기</Button>
        </>
      )}
    >
      {unfinished ? (
        <Box>
          {CREATE_STEPS.map((step, index) => (
            <Box key={step.code} sx={rowSx}>
              <Typography variant="body2" color="text.secondary">{step.label}</Typography>
              <Typography variant="body2" color={index === failedAt ? 'error' : 'text.primary'}>{stepState(index)}</Typography>
            </Box>
          ))}
          <Alert severity="info" sx={{ mt: 2 }}>
            {tenant.dbStatus === 'CREATING' ? '생성 중입니다. 10분 넘게 끝나지 않으면 다시 시도할 수 있습니다.' : '생성이 끝나지 않은 테넌트는 로그인할 수 없습니다.'}
          </Alert>
        </Box>
      ) : (
        <Box>
          {[
            ['DB명', tenant.dbName],
            ['DB 서버', tenant.dbServer],
            ['DB 상태', DB_STATUS_LABELS[tenant.dbStatus]],
            ['적용 버전', tenant.appliedVersion],
            ['구분', tenant.central ? '중앙 DB (플랫폼)' : '전용 DB'],
          ].map(([label, value]) => (
            <Box key={label} sx={rowSx}>
              <Typography variant="body2" color="text.secondary">{label}</Typography>
              <Typography variant="body2">{value}</Typography>
            </Box>
          ))}
        </Box>
      )}
    </CommonDialog>
  );
}

type MigrationProps = { tenants: TenantRow[]; canApply: boolean; onClose: (applied: boolean) => void };

/** 테넌트를 하나씩 적용한다. 실패해도 다음 테넌트는 계속하며, 실행 중에는 닫지 않는다. */
export function TenantMigrationDialog({ tenants: initial, canApply, onClose }: MigrationProps) {
  // 적용 중에 목록이 바뀌어도 창의 대상은 연 시점 그대로 둔다.
  const [tenants] = useState(initial);
  const [states, setStates] = useState<Record<string, { text: string; failed?: boolean }>>({});
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  // 화면을 벗어나면 다음 테넌트는 시작하지 않는다.
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => { left.current = true; };
  }, []);
  const report = (id: string, text: string, failed = false) =>
    setStates((current) => ({ ...current, [id]: { text, failed } }));

  const apply = async () => {
    setRunning(true);
    for (const tenant of tenants) {
      if (left.current) return;
      report(tenant.id, '적용 중');
      try {
        const result = await migrateTenant(tenant.id);
        if (result.success) report(tenant.id, `완료 · 버전 ${result.appliedVersion}`);
        else report(tenant.id, `실패: ${result.message ?? '서버 로그를 확인해 주세요.'}`, true);
      } catch (cause) {
        const rejected = cause instanceof ApiResponseError ? cause : undefined;
        report(tenant.id, `실패: ${rejected?.message ?? '결과를 확인하지 못했습니다. 목록에서 적용 버전을 확인해 주세요.'}`, true);
        if (rejected?.status === 401) break;
      }
    }
    setRunning(false);
    setFinished(true);
  };

  const close = () => {
    if (!running) onClose(finished);
  };

  return (
    <CommonDialog
      open
      onClose={close}
      title="마이그레이션"
      size="xs"
      fullScreenOnMobile
      actions={(
        <>
          <Button variant="contained" disabled={!canApply || running || finished || tenants.length === 0} onClick={() => void apply()}>적용</Button>
          <Button onClick={close} disabled={running}>{finished ? '닫기' : '취소'}</Button>
        </>
      )}
    >
      <Box>
        {tenants.length === 0 ? <Typography variant="body2" color="text.secondary">적용할 대상이 없습니다.</Typography> : null}
        {tenants.map((tenant) => (
          <Box key={tenant.id} sx={rowSx}>
            <Typography variant="body2">{tenant.tenantName}</Typography>
            <Typography variant="body2" color={states[tenant.id]?.failed ? 'error' : 'text.primary'}>
              {states[tenant.id]?.text ?? `${tenant.appliedVersion} · 대기 ${tenant.pendingCount}건`}
            </Typography>
          </Box>
        ))}
        <Alert severity="info" sx={{ mt: 2 }}>한 테넌트씩 순서대로 적용합니다. 실패한 SQL은 되돌리고 그 테넌트는 거기서 멈춥니다. 적용 전에 대상 DB를 백업해야 합니다.</Alert>
      </Box>
    </CommonDialog>
  );
}
