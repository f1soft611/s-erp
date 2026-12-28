import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import type { EmployeePickerMultipleProps } from '../src/shared/components/employee-picker';

const picker = vi.hoisted(() => ({ pick: [] as number[] }));

vi.mock('../src/shared/components/employee-picker', () => ({
  EmployeePickerDialog: ({ open, selected = [], onApply }: EmployeePickerMultipleProps) =>
    open ? (
      <div role="dialog" aria-label="참조자 선택">
        <span data-testid="picker-initial">{selected.map((item) => item.userId).join(',')}</span>
        <button
          type="button"
          onClick={() =>
            onApply(
              picker.pick.map((userId) => ({
                userId, userNm: `사원${userId}`, departmentId: null, departmentNm: '',
                positionCode: '', positionNm: '', employeeNo: '',
              })),
            )
          }
        >
          적용
        </button>
      </div>
    ) : null,
}));

import { DocumentReferenceField } from '../src/pages/groupware/documents/write/components/DocumentReferenceField';

const users = [1, 2, 3].map((id) => ({ value: String(id), label: `사원${id}` }));

function openPicker(referenceUserIds: string[], onChange = vi.fn()) {
  render(
    <DocumentReferenceField userOptions={users} referenceUserIds={referenceUserIds} onChange={onChange} />,
  );
  fireEvent.click(screen.getByRole('button', { name: '사용자 도움창' }));
  return onChange;
}

describe('참조자 사용자 도움창', () => {
  it('글자 대신 아이콘 버튼으로 연다', () => {
    render(<DocumentReferenceField userOptions={users} referenceUserIds={[]} onChange={vi.fn()} />);

    const button = screen.getByRole('button', { name: '사용자 도움창' });
    expect(button).toHaveTextContent('');
    expect(button.querySelector('svg')).not.toBeNull();
  });

  it('현재 참조자를 체크한 상태로 열고 여러 명을 한 번에 적용한다', () => {
    picker.pick = [1, 2, 3];
    const onChange = openPicker(['1']);

    expect(screen.getByTestId('picker-initial')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: '적용' }));

    expect(onChange).toHaveBeenCalledWith(['1', '2', '3']);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('참조자로 지정할 수 없는 사람은 빼고 인원을 알려준다', () => {
    picker.pick = [2, 99];
    const onChange = openPicker([]);

    fireEvent.click(screen.getByRole('button', { name: '적용' }));

    expect(onChange).toHaveBeenCalledWith(['2']);
    expect(screen.getByRole('status')).toHaveTextContent('1명은 참조자로 지정할 수 없어 제외했습니다.');
    // 안내 문구는 다른 버튼을 다음 줄로 밀지 않도록 맨 뒤에 놓인다.
    expect(screen.getByRole('status')).toHaveStyle({ order: '1' });
  });
});
