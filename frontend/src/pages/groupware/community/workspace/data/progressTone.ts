/** 진행률 막대의 색(고른 시안 A). 100 이상은 완료색이다. */
export const progressTone = (done: boolean) =>
  done
    ? { main: '#16a34a', gradient: 'linear-gradient(90deg, #16a34a, #4ade80)' }
    : { main: '#1d4ed8', gradient: 'linear-gradient(90deg, #1d4ed8, #38bdf8)' };
