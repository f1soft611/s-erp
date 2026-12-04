import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  SALES_STATUS_TONES,
  SalesStatusBadge,
  getSalesStatusTone,
} from '../src/pages/sales/shared/SalesStatusBadge';

const LINE_STATUSES = ['대기', '출하계획', '부분출하', '출하완료', '명세서발행', '매출마감'];

it('gives every line status its own colour so the sales screens read the same', () => {
  const tones = LINE_STATUSES.map((status) => getSalesStatusTone(status));
  expect(new Set(tones).size).toBe(LINE_STATUSES.length);
});

it('covers the order header statuses and falls back to the default colour', () => {
  ['수주등록', '생산대기', '생산중', '출하완료', '취소'].forEach((status) => {
    expect(SALES_STATUS_TONES[status]).toBeDefined();
  });
  expect(getSalesStatusTone('알 수 없음')).toBe('default');
  expect(getSalesStatusTone(null)).toBe('default');
});

it('renders a small filled chip with the status text, or a dash when empty', () => {
  const { rerender } = render(<SalesStatusBadge status="명세서발행" />);
  const chip = screen.getByText('명세서발행').closest('.MuiChip-root');
  expect(chip).toHaveClass('MuiChip-sizeSmall', 'MuiChip-filled', 'MuiChip-colorSecondary');

  rerender(<SalesStatusBadge status="출하완료" label="출하 완료" />);
  expect(screen.getByText('출하 완료')).toBeInTheDocument();

  rerender(<SalesStatusBadge status={null} />);
  expect(screen.getByText('-')).toBeInTheDocument();
});
