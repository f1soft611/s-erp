import { Chip } from '@mui/material';

/**
 * 영업 전 화면이 공유하는 상태 배지.
 * 다른 현황 화면의 상태 배지와 같은 형태(MUI Chip small, 채움)이고,
 * 상태 값(공통코드 SALES_LINE_STATUS 값과 수주 헤더 상태)별 색은 이 표 한 곳에서만 정한다.
 */
export type SalesStatusTone =
  | 'default'
  | 'info'
  | 'warning'
  | 'success'
  | 'secondary'
  | 'primary'
  | 'error';

export const SALES_STATUS_TONES: Record<string, SalesStatusTone> = {
  // 라인 상태(SALES_LINE_STATUS)
  대기: 'default',
  출하계획: 'info',
  부분출하: 'warning',
  출하완료: 'success',
  명세서발행: 'secondary',
  매출마감: 'primary',
  // 수주 헤더 상태
  수주등록: 'default',
  생산대기: 'info',
  생산중: 'warning',
  취소: 'error',
};

export function getSalesStatusTone(status: string | null | undefined): SalesStatusTone {
  return (status && SALES_STATUS_TONES[status]) || 'default';
}

export type SalesStatusBadgeProps = {
  /** 상태 값(공통코드 값). 비어 있으면 '-'를 보여 준다. */
  status: string | null | undefined;
  /** 공통코드 이름으로 바꿔 보여 줄 때 사용한다. 없으면 status를 그대로 쓴다. */
  label?: string | null;
};

export function SalesStatusBadge({ status, label }: SalesStatusBadgeProps) {
  const tone = getSalesStatusTone(status);
  return (
    <Chip
      size="small"
      color={tone}
      label={label || status || '-'}
      data-status-tone={tone}
    />
  );
}
