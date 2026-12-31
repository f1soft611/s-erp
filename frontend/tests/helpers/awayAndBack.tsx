import type { ReactNode } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

function Buttons() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate('/away')}>test-away</button>
      <button type="button" onClick={() => navigate(-1)}>test-back</button>
    </>
  );
}

/** 화면을 벗어났다가 뒤로 가기로 돌아오는 흐름을 재현한다. */
export function AwayAndBack({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <Routes>
        <Route path="/" element={children} />
        <Route path="*" element={<div>다른 화면</div>} />
      </Routes>
      <Buttons />
    </MemoryRouter>
  );
}

export const goAway = () => fireEvent.click(screen.getByRole('button', { name: 'test-away' }));
export const goBack = () => fireEvent.click(screen.getByRole('button', { name: 'test-back' }));
