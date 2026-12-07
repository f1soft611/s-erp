import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { WorkplaceWorkerPage } from '../src/pages/pr/workplace-worker/WorkplaceWorkerPage';
import {
  fetchWorkplaces, fetchWorkers, saveWorkers,
} from '../src/pages/pr/workplace-worker/services/workplaceWorker.service';
import { NotificationContext } from '../src/shared/context/notification';

// F1Grid 는 열이 많고 화면보다 넓으면 보이는 열만 그린다. jsdom 폭을 넓혀 모든 열을 그리게 한다.
const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 2000 });
});
afterAll(() => {
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
});

vi.mock('../src/pages/pr/workplace-worker/services/workplaceWorker.service', () => ({
  fetchWorkplaces: vi.fn(async () => [
    { groupId: 1, name: '사출', inactive: false, workerCount: 2 },
    { groupId: 2, name: '인쇄', inactive: false, workerCount: 0 },
  ]),
  fetchWorkers: vi.fn(async (groupId: number) => (groupId === 1
    ? [{ mapId: 10, userId: 100, userNm: '차나카', departmentNm: '생산1팀', teamLeader: false, sortSeq: 0 }]
    : [])),
  saveWorkers: vi.fn(async () => []),
}));

vi.mock('../src/shared/components/employee-picker', () => ({
  EmployeePickerDialog: ({ open, onApply }: { open: boolean; onApply: (items: Array<{ userId: number; userNm: string; departmentNm: string }>) => void }) => (
    open ? (
      <button type="button" onClick={() => onApply([
        { userId: 100, userNm: '차나카', departmentNm: '생산1팀' },
        { userId: 200, userNm: '추민희', departmentNm: '생산지원1팀' },
      ])}
      >
        사원 담기
      </button>
    ) : null
  ),
}));

const full = { read: true, create: true, update: true, delete: true } as never;

function renderPage() {
  return render(
    <MemoryRouter>
      <WorkplaceWorkerPage
        selectedModule={{ id: 'pr', name: '생산관리' } as never}
        currentMenuName="작업장별 작업자등록"
        content={{ description: '' } as never}
        breadcrumbItems={['생산관리', '기준정보', '작업장별 작업자등록']}
        selectedMenuPermissions={full}
      />
    </MemoryRouter>,
  );
}

describe('작업장별 작업자등록', () => {
  beforeEach(() => vi.clearAllMocks());

  it('좌측 작업장 목록을 조회하고 설정인원을 보여 준다', async () => {
    renderPage();
    expect(await screen.findByText('사출')).toBeInTheDocument();
    expect(screen.getByText('인쇄')).toBeInTheDocument();
    expect(fetchWorkplaces).toHaveBeenCalledTimes(1);
    expect(fetchWorkers).not.toHaveBeenCalled();
  });

  it('작업장을 고르면 그 작업장의 작업자를 조회한다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await waitFor(() => expect(fetchWorkers).toHaveBeenCalledWith(1));
    expect(await screen.findByText('차나카')).toBeInTheDocument();
    expect(screen.getByText('생산1팀')).toBeInTheDocument();
  });

  it('작업자 추가로 사원을 담으면 그리드에 새 행이 생기고 이미 있는 작업자는 중복 추가되지 않는다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('차나카');
    fireEvent.click(screen.getByRole('button', { name: '작업자 추가' }));
    fireEvent.click(await screen.findByRole('button', { name: '사원 담기' }));
    expect(await screen.findByText('추민희')).toBeInTheDocument();
    expect(screen.getAllByText('차나카')).toHaveLength(1);
    expect(screen.getByRole('button', { name: '저장' })).toBeEnabled();
  });

  it('조장 체크 후 저장하면 추가·수정 내용을 함께 보낸다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('차나카');
    const teamLeaderCheckbox = screen.getByRole('checkbox', { name: '조장 10' });
    fireEvent.click(teamLeaderCheckbox);
    expect(teamLeaderCheckbox).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: '작업자 추가' }));
    fireEvent.click(await screen.findByRole('button', { name: '사원 담기' }));
    await screen.findByText('추민희');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(saveWorkers).toHaveBeenCalledTimes(1));
    const [groupId, payload] = (saveWorkers as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(groupId).toBe(1);
    expect(payload).toMatchObject({
      added: [{ userId: 200 }],
      updated: [{ mapId: 10, teamLeader: true }],
      deletedMapIds: [],
    });
  });

  it('신규로 추가한 작업자의 조장 체크도 저장 시 함께 보낸다', async () => {
    const randomUUID = vi.spyOn(crypto, 'randomUUID').mockReturnValue('fixed-uuid' as `${string}-${string}-${string}-${string}-${string}`);
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('차나카');
    fireEvent.click(screen.getByRole('button', { name: '작업자 추가' }));
    fireEvent.click(await screen.findByRole('button', { name: '사원 담기' }));
    await screen.findByText('추민희');
    fireEvent.click(screen.getByRole('checkbox', { name: '조장 new-fixed-uuid' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(saveWorkers).toHaveBeenCalledTimes(1));
    const [, payload] = (saveWorkers as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(payload).toMatchObject({ added: [{ userId: 200, teamLeader: true }] });
    randomUUID.mockRestore();
  });

  it('저장 성공을 토스트로 보여 준다', async () => {
    const showSuccess = vi.fn();
    render(
      <NotificationContext.Provider value={{ showSuccess, showWarning: vi.fn(), showError: vi.fn() }}>
        <MemoryRouter>
          <WorkplaceWorkerPage
            selectedModule={{ id: 'pr', name: '생산관리' } as never}
            currentMenuName="작업장별 작업자등록"
            content={{ description: '' } as never}
            breadcrumbItems={['생산관리', '기준정보', '작업장별 작업자등록']}
            selectedMenuPermissions={full}
          />
        </MemoryRouter>
      </NotificationContext.Provider>,
    );
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('차나카');
    fireEvent.click(screen.getByRole('button', { name: '작업자 추가' }));
    fireEvent.click(await screen.findByRole('button', { name: '사원 담기' }));
    await screen.findByText('추민희');
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('작업자를 저장했습니다.'));
  });

  it('미저장 변경이 있을 때 다른 작업장을 고르면 확인 창을 띄운다', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사출'));
    await screen.findByText('차나카');
    fireEvent.click(screen.getByRole('button', { name: '작업자 추가' }));
    fireEvent.click(await screen.findByRole('button', { name: '사원 담기' }));
    await screen.findByText('추민희');
    fireEvent.click(screen.getByText('인쇄'));
    expect(await screen.findByText('저장하지 않은 변경사항')).toBeInTheDocument();
    expect(fetchWorkers).not.toHaveBeenCalledWith(2);
  });
});
