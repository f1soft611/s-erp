import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WidgetPreviewSkeleton } from '../src/pages/dashboard/overview/components/WidgetPreviewSkeleton';

describe('위젯 설정 미리보기 뼈대', () => {
  it('기준월 수주 요약은 실제 위젯처럼 카드 3개로 보여 준다', () => {
    render(<WidgetPreviewSkeleton widgetKey="sales.summary" />);
    expect(screen.getAllByTestId('preview-metric-card')).toHaveLength(3);
  });
});
