import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageMessageSlot } from '../src/shared/components/PageMessageSlot';

describe('PageMessageSlot', () => {
  it('shows only the first message that is present', () => {
    render(
      <PageMessageSlot>
        {null}
        <p>기준일 오류</p>
        <p>처리 오류</p>
        {false}
        <p>입력 검증</p>
      </PageMessageSlot>,
    );
    expect(screen.getByText('기준일 오류')).toBeInTheDocument();
    expect(screen.queryByText('처리 오류')).not.toBeInTheDocument();
    expect(screen.queryByText('입력 검증')).not.toBeInTheDocument();
  });

  it('renders nothing when no message is present', () => {
    const { container } = render(<PageMessageSlot>{null}{undefined}{false}</PageMessageSlot>);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the next message once the higher priority one is gone', () => {
    const view = (blocking: boolean) => (
      <PageMessageSlot>
        {blocking ? <p>공통코드 오류</p> : null}
        <p>처리 오류</p>
      </PageMessageSlot>
    );
    const { rerender } = render(view(true));
    expect(screen.queryByText('처리 오류')).not.toBeInTheDocument();
    rerender(view(false));
    expect(screen.getByText('처리 오류')).toBeInTheDocument();
  });
});
