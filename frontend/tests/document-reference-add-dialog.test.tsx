import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import type { EmployeePickerMultipleProps } from '../src/shared/components/employee-picker';

const picker = vi.hoisted(() => ({ pick: [] as number[] }));

vi.mock('../src/shared/components/employee-picker', () => ({
  EmployeePickerDialog: ({ open, onApply }: EmployeePickerMultipleProps) =>
    open ? (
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
        도움창 적용
      </button>
    ) : null,
}));

import { DocumentReferenceAddDialog } from '../src/pages/groupware/documents/write/components/DocumentReferenceAddDialog';

const options = [1, 2, 3, 4, 5].map((id) => ({ value: String(id), label: `사원${id}` }));

function renderDialog(selectedUserIds: string[], isSubmitting = false) {
  const onSelectionChange = vi.fn();
  render(
    <DocumentReferenceAddDialog
      open
      options={options}
      selectedUserIds={selectedUserIds}
      isSubmitting={isSubmitting}
      onSelectionChange={onSelectionChange}
      onClose={vi.fn()}
      onSubmit={vi.fn()}
    />,
  );
  return onSelectionChange;
}

describe('참조자 추가 팝업', () => {
  it('도움창에서 여러 명을 고르고, 후보가 아닌 사람은 빼고 알려준다', () => {
    picker.pick = [1, 2, 99];
    const onSelectionChange = renderDialog([]);

    fireEvent.click(screen.getByRole('button', { name: '사용자 도움창' }));
    fireEvent.click(screen.getByRole('button', { name: '도움창 적용' }));

    expect(onSelectionChange).toHaveBeenCalledWith(['1', '2']);
    expect(screen.getByRole('status')).toHaveTextContent('1명은 참조자로 지정할 수 없어 제외했습니다.');
  });

  it('고른 사람을 인원수와 세로 목록으로 보여주고 뺄 수 있다', () => {
    const onSelectionChange = renderDialog(['1', '2', '3', '4', '5']);

    expect(screen.getByRole('button', { name: '참조 5명' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: '사원3 삭제' }));
    expect(onSelectionChange).toHaveBeenCalledWith(['1', '2', '4', '5']);
  });

  it('검색해서 고르면 뒤에 덧붙인다', () => {
    const onSelectionChange = renderDialog(['1']);

    fireEvent.mouseDown(screen.getByRole('combobox', { name: '참조 대상 검색' }));
    expect(screen.queryByRole('option', { name: /사원1/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /사원4/ }));

    expect(onSelectionChange).toHaveBeenCalledWith(['1', '4']);
  });

  it('추가 중에는 선택을 바꿀 수 없다', () => {
    renderDialog(['1'], true);

    expect(screen.getByRole('combobox', { name: '참조 대상 검색' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '사용자 도움창' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '사원1 삭제' })).toBeDisabled();
  });
});
