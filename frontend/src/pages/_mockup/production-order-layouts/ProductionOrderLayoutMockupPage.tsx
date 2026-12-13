import { useState } from 'react';
import {
  Alert, Box, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { VariantMesStyle } from './VariantMesStyle';
import { VariantSlideOver } from './VariantSlideOver';
import { VariantStacked } from './VariantStacked';
import { VariantTabs } from './VariantTabs';
import { useProductionOrderMockup } from './useProductionOrderMockup';

type Variant = 'stacked' | 'tabs' | 'mes' | 'slideover';

const VARIANT_LABELS: Record<Variant, string> = {
  stacked: 'A. 세로 적층형',
  tabs: 'B. 탭형(작업표준서 스타일)',
  mes: 'C. MES 리스트+하단패널형',
  slideover: 'D. 리스트+상세 슬라이드패널형',
};

/**
 * 생산지시등록 화면 구성안 비교용 목업. 실제 백엔드·메뉴와 연결되지 않은 임시 개발 라우트다.
 * 설계가 확정되면 이 폴더(_mockup/production-order-layouts)는 삭제한다.
 */
export function ProductionOrderLayoutMockupPage() {
  const [variant, setVariant] = useState<Variant>('stacked');
  const state = useProductionOrderMockup();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', bgcolor: 'grey.100', p: 2, gap: 1.5 }}>
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>생산지시등록 화면 구성안 비교 (목업)</Typography>
        <Typography variant="body2" color="text.secondary">
          데이터는 모두 가짜입니다(품목관리의 [가상] 초콜릿 바 샘플 품목 기준). 체크박스·공정계획 생성·소요량 계산·품목통합검색 동작은 네 안 모두 동일한 로직을 공유하고, 레이아웃만 다릅니다.
        </Typography>
      </Box>
      <Alert severity="warning" sx={{ py: 0 }}>임시 목업 화면입니다. 설계 결정 후 삭제됩니다. (/mockup/production-order)</Alert>
      <ToggleButtonGroup
        value={variant}
        exclusive
        size="small"
        onChange={(_event, value) => { if (value) setVariant(value); }}
      >
        {(Object.keys(VARIANT_LABELS) as Variant[]).map((key) => (
          <ToggleButton key={key} value={key}>{VARIANT_LABELS[key]}</ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        {variant === 'stacked' ? <VariantStacked state={state} /> : null}
        {variant === 'tabs' ? <VariantTabs state={state} /> : null}
        {variant === 'mes' ? <VariantMesStyle state={state} /> : null}
        {variant === 'slideover' ? <VariantSlideOver state={state} /> : null}
      </Box>
    </Box>
  );
}

export default ProductionOrderLayoutMockupPage;
