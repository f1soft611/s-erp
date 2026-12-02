const SPLASH_ID = 'boot-splash';
const FADE_MS = 250;
const VISIBLE_OPACITY = 0.05;

type BootMenuToken = { splash: HTMLElement };
type BootProgress = {
  viewReady: boolean;
  pendingMenu: BootMenuToken | null;
  succeeded: boolean;
};

const progressBySplash = new WeakMap<HTMLElement, BootProgress>();

function getProgress(splash: HTMLElement): BootProgress {
  let progress = progressBySplash.get(splash);
  if (!progress) {
    progress = { viewReady: false, pendingMenu: null, succeeded: true };
    progressBySplash.set(splash, progress);
  }
  return progress;
}

function setBootMessage(splash: HTMLElement, message: string) {
  const text = splash.querySelector('.bs-msg');
  if (text) text.textContent = message;
  splash.setAttribute('aria-label', message);
}

function finishIfReady(splash: HTMLElement, progress: BootProgress) {
  if (!progress.viewReady || progress.pendingMenu) return;
  if (progress.succeeded) {
    setBootMessage(splash, '출발 준비가 완료되었습니다!');
    setBootMessage(splash, '곧 출발합니다.');
  }
  dismissBootSplash();
}

export function beginBootMenuLoad(): BootMenuToken | null {
  const splash = document.getElementById(SPLASH_ID);
  if (!splash || splash.classList.contains('is-leaving')) return null;
  const token = { splash };
  const progress = getProgress(splash);
  progress.pendingMenu = token;
  progress.succeeded = false;
  setBootMessage(splash, '데이터를 불러오고 있습니다...');
  return token;
}

export function finishBootMenuLoad(token: BootMenuToken | null, succeeded: boolean) {
  if (!token || document.getElementById(SPLASH_ID) !== token.splash) return;
  const progress = getProgress(token.splash);
  if (progress.pendingMenu !== token) return;
  progress.pendingMenu = null;
  progress.succeeded = succeeded;
  finishIfReady(token.splash, progress);
}

export function cancelBootMenuLoad(token: BootMenuToken | null) {
  finishBootMenuLoad(token, false);
}

export function markBootViewReady() {
  const splash = document.getElementById(SPLASH_ID);
  if (!splash || splash.classList.contains('is-leaving')) return;
  const progress = getProgress(splash);
  progress.viewReady = true;
  finishIfReady(splash, progress);
}

/**
 * index.html의 정적 스플래시를 제거한다.
 * 아직 눈에 보이지 않으면(표시 지연 300ms 이내) 즉시 제거하고,
 * 보이는 중이면 페이드아웃 후 제거한다.
 */
export function dismissBootSplash() {
  const splash = document.getElementById(SPLASH_ID);
  if (!splash || splash.classList.contains('is-leaving')) return;

  const opacity = Number.parseFloat(window.getComputedStyle(splash).opacity);
  if (!(opacity >= VISIBLE_OPACITY)) {
    splash.remove();
    return;
  }

  splash.classList.add('is-leaving');
  window.setTimeout(() => splash.remove(), FADE_MS);
}

/** 준비 신호가 오지 않아도 스플래시가 화면을 계속 덮지 않도록 강제 해제한다. */
export function scheduleBootSplashFailsafe(delayMs: number) {
  return window.setTimeout(dismissBootSplash, delayMs);
}
