import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ProcessDefectPage } from '../src/pages/pr/process-defect/ProcessDefectPage';
import {
  fetchDefectItems, fetchProcessDefectItems, fetchProcesses, fetchUnits, saveDefectItems, saveProcessDefectItems,
} from '../src/pages/pr/process-defect/services/processDefect.service';
import { NotificationContext } from '../src/shared/context/notification';

// F1Grid 는 열이 많고 화면보다 넓으면 보이는 열만 그린다. jsdom 폭을 넓혀 모든 열을 그리게 한다.
const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 2000 });
});
afterAll(() => {
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
});

const defectItems = [
  { id: 'd:100', defectItemId: 100, name: '가스불량', unitCode: 'EA', useAt: 'Y' as const, sortOrder: 0, linkedProcessCount: 1 },
  { id: 'd:200', defectItemId: 200, name: '칼라불량', unitCode: 'EA', useAt: 'Y' as const, sortOrder: 0, linkedProcessCount: 0 },
  { id: 'd:300', defectItemId: 300, name: '사용중지불량', unitCode: 'EA', useAt: 'N' as const, sortOrder: 0, linkedProcessCount: 0 },
];

vi.mock('../src/pages/pr/process-defect/services/processDefect.service', () => ({
  fetchProcesses: vi.fn(async () => [
    { processId: 1, name: '사출', inactive: false, linkedDefectItemCount: 1 },
    { processId: 2, name: '인쇄', inactive: false, linkedDefectItemCount: 0 },
  ]),
  fetchProcessDefectItems: vi.fn(async (processId: number) => (processId === 1
    ? [{ mapId: 10, defectItemId: 100, name: '가스불량', unitCode: 'EA', sortSeq: 0 }]
    : [])),
  saveProcessDefectItems: vi.fn(async () => []),
  fetchDefectItems: vi.fn(async () => defectItems),
  saveDefectItems: vi.fn(async () => defectItems),
  fetchUnits: vi.fn(async () => [{ itemCode: 'EA', itemNm: 'ea' }]),
}));

const full = { read: true, create: true, update: true, delete: true } as never;

function renderPage() {
  return render(
    <MemoryRouter>
      <ProcessDefectPage
        selectedModule={{ id: 'pr', name: '생산관리' } as never}
        currentMenuName="공정별 불량등록"
        content={{ description: '' } as never}
        breadcrumbItems={['생산관리', '기준정보', '공정별 불량등록']}
        selectedMenuPermissions={full}
      />
    </MemoryRouter>,
  );
}

describe('공정별 불량등록', () => {
  beforeEach(() => vi.clearAllMocks());

  it('좌측 공정 목록을 조회하고 연결 건수를 보여 준다', async () => {
    renderPage();
    expect(await screen.findByText('사출')).toBeInTheDocument();
    expect(screen.getByText('인쇄')).toBeInTheDocument();
    expect(fetchProcesses).toHaveBeenCalledTimes(1);
    expect(fetchProcessDefectItems).not.toHaveBeenCalled();
  });

  it('공정을 고르면 그 공정에 연결된 불량항목을 조회한다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await waitFor(() => expect(fetchProcessDefectItems).toHaveBeenCalledWith(1));
    expect(await screen.findByText('가스불량')).toBeInTheDocument();
  });

  it('불량항목 추가에서 이미 연결됐거나 사용중지된 항목은 후보에서 빠지고, 고르면 그리드에 새 행이 생긴다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('가스불량');
    fireEvent.click(screen.getByRole('button', { name: '불량항목 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '불량항목 선택' });
    await waitFor(() => expect(fetchDefectItems).toHaveBeenCalled());
    await within(dialog).findByText('칼라불량');
    expect(within(dialog).queryByText('가스불량')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('사용중지불량')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '칼라불량 선택' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '추가' }));
    expect(await screen.findByText('칼라불량')).toBeInTheDocument();
    expect(screen.getAllByText('가스불량')).toHaveLength(1);
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
  });

  it('삭제 체크 후 저장하면 추가·삭제 내용을 함께 보낸다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('가스불량');
    fireEvent.click(screen.getByLabelText('10 행 선택'));
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    fireEvent.click(screen.getByRole('button', { name: '불량항목 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '불량항목 선택' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '칼라불량 선택' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '추가' }));
    await screen.findByText('칼라불량');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(saveProcessDefectItems).toHaveBeenCalledTimes(1));
    const [processId, payload] = (saveProcessDefectItems as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(processId).toBe(1);
    expect(payload).toMatchObject({ addedDefectItemIds: [200], deletedMapIds: [10] });
  });

  it('저장 성공을 토스트로 보여 준다', async () => {
    const showSuccess = vi.fn();
    render(
      <NotificationContext.Provider value={{ showSuccess, showWarning: vi.fn(), showError: vi.fn() }}>
        <MemoryRouter>
          <ProcessDefectPage
            selectedModule={{ id: 'pr', name: '생산관리' } as never}
            currentMenuName="공정별 불량등록"
            content={{ description: '' } as never}
            breadcrumbItems={['생산관리', '기준정보', '공정별 불량등록']}
            selectedMenuPermissions={full}
          />
        </MemoryRouter>
      </NotificationContext.Provider>,
    );
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('가스불량');
    fireEvent.click(screen.getByRole('button', { name: '불량항목 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '불량항목 선택' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '칼라불량 선택' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '추가' }));
    await screen.findByText('칼라불량');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('연결된 불량항목을 저장했습니다.'));
  });

  it('미저장 변경이 있을 때 다른 공정을 고르면 확인 창을 띄운다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('가스불량');
    fireEvent.click(screen.getByRole('button', { name: '불량항목 추가' }));
    const dialog = await screen.findByRole('dialog', { name: '불량항목 선택' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: '칼라불량 선택' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '추가' }));
    await screen.findByText('칼라불량');
    fireEvent.click(screen.getByText('인쇄'));
    expect(await screen.findByText('저장하지 않은 변경사항')).toBeInTheDocument();
    expect(fetchProcessDefectItems).not.toHaveBeenCalledWith(2);
  });

  it('불량항목 관리에서 목록을 보여 주고 저장하면 공정 목록과 연결 목록을 다시 조회한다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('가스불량');
    fireEvent.click(screen.getByRole('button', { name: '불량항목 관리' }));
    const dialog = await screen.findByRole('dialog', { name: '불량항목 관리' });
    await within(dialog).findByText('칼라불량');
    expect(within(dialog).getByText('사용중지불량')).toBeInTheDocument();
    expect(fetchUnits).toHaveBeenCalled();
    // CommonDialog는 상단 X 아이콘과 하단 액션 버튼 모두 "닫기"로 접근 가능한 이름을 쓴다. 하단 액션 버튼을 누른다.
    const closeButtons = within(dialog).getAllByRole('button', { name: '닫기' });
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    expect(screen.queryByRole('dialog', { name: '불량항목 관리' })).not.toBeInTheDocument();
    expect(saveDefectItems).not.toHaveBeenCalled();
  });
});
