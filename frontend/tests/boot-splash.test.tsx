import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  beginBootMenuLoad,
  cancelBootMenuLoad,
  dismissBootSplash,
  finishBootMenuLoad,
  markBootViewReady,
  scheduleBootSplashFailsafe,
} from '../src/shared/bootSplash';
import { BootSplashReady } from '../src/shared/components/BootSplashReady';

const indexHtml = readFileSync(resolve(__dirname, '../index.html'), 'utf-8');

function addSplash(opacity: string) {
  const splash = document.createElement('div');
  splash.id = 'boot-splash';
  splash.style.opacity = opacity;
  splash.innerHTML = '<div class="bs-msg">시스템 시동을 걸고 있습니다...</div>';
  document.body.appendChild(splash);
  return splash;
}

afterEach(() => {
  document.getElementById('boot-splash')?.remove();
  vi.useRealTimers();
});

describe('boot splash dismiss', () => {
  it('removes the splash immediately when it has not become visible yet', () => {
    addSplash('0');
    dismissBootSplash();
    expect(document.getElementById('boot-splash')).toBeNull();
  });

  it('fades out a visible splash before removing it', () => {
    vi.useFakeTimers();
    const splash = addSplash('1');
    dismissBootSplash();
    expect(splash).toHaveClass('is-leaving');
    expect(document.getElementById('boot-splash')).not.toBeNull();
    vi.advanceTimersByTime(400);
    expect(document.getElementById('boot-splash')).toBeNull();
  });

  it('does nothing when there is no splash', () => {
    expect(() => dismissBootSplash()).not.toThrow();
  });

  it('dismisses when the ready component commits', () => {
    addSplash('0');
    render(<BootSplashReady />);
    expect(document.getElementById('boot-splash')).toBeNull();
  });

  it('dismisses after the failsafe delay even without a ready signal', () => {
    vi.useFakeTimers();
    addSplash('0');
    scheduleBootSplashFailsafe(15000);
    vi.advanceTimersByTime(14999);
    expect(document.getElementById('boot-splash')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(document.getElementById('boot-splash')).toBeNull();
  });
});

describe('boot splash progress', () => {
  it('waits for the actual menu request and reports completion before leaving', () => {
    vi.useFakeTimers();
    const splash = addSplash('1');
    const labels = vi.spyOn(splash, 'setAttribute');
    const token = beginBootMenuLoad();
    expect(splash.querySelector('.bs-msg')).toHaveTextContent('데이터를 불러오고 있습니다...');
    render(<BootSplashReady />);
    expect(splash).not.toHaveClass('is-leaving');

    finishBootMenuLoad(token, true);
    expect(labels).toHaveBeenCalledWith('aria-label', '출발 준비가 완료되었습니다!');
    expect(labels).toHaveBeenCalledWith('aria-label', '곧 출발합니다.');
    expect(splash).toHaveClass('is-leaving');
  });

  it('waits for the route commit when data completes first', () => {
    const splash = addSplash('1');
    const token = beginBootMenuLoad();
    finishBootMenuLoad(token, true);
    expect(splash).not.toHaveClass('is-leaving');
    markBootViewReady();
    expect(splash).toHaveClass('is-leaving');
  });

  it('immediately removes an unseen splash when menu data and view are ready', () => {
    const splash = addSplash('0');
    const token = beginBootMenuLoad();
    markBootViewReady();
    finishBootMenuLoad(token, true);
    expect(splash).not.toBeInTheDocument();
  });

  it('does not report success when the menu request fails', () => {
    const splash = addSplash('1');
    const labels = vi.spyOn(splash, 'setAttribute');
    const token = beginBootMenuLoad();
    markBootViewReady();
    finishBootMenuLoad(token, false);
    expect(splash).toHaveClass('is-leaving');
    expect(labels).not.toHaveBeenCalledWith('aria-label', '출발 준비가 완료되었습니다!');
    expect(labels).not.toHaveBeenCalledWith('aria-label', '곧 출발합니다.');
  });

  it('ignores a stale cancellation or completion after a new menu load starts', () => {
    const splash = addSplash('1');
    const oldToken = beginBootMenuLoad();
    const newToken = beginBootMenuLoad();
    markBootViewReady();
    cancelBootMenuLoad(oldToken);
    finishBootMenuLoad(oldToken, true);
    expect(splash).not.toHaveClass('is-leaving');
    finishBootMenuLoad(newToken, true);
    expect(splash).toHaveClass('is-leaving');
  });

  it('releases the splash without a success message when the active load is cancelled', () => {
    const splash = addSplash('1');
    const labels = vi.spyOn(splash, 'setAttribute');
    const token = beginBootMenuLoad();
    markBootViewReady();
    cancelBootMenuLoad(token);
    expect(splash).toHaveClass('is-leaving');
    expect(labels).not.toHaveBeenCalledWith('aria-label', '출발 준비가 완료되었습니다!');
  });

  it('safely ignores progress when no splash exists', () => {
    const token = beginBootMenuLoad();
    expect(() => {
      markBootViewReady();
      finishBootMenuLoad(token, true);
      cancelBootMenuLoad(token);
    }).not.toThrow();
  });
});

describe('index.html boot splash contract', () => {
  it('places the splash before #root so it shows before the bundle loads', () => {
    const splashAt = indexHtml.indexOf('id="boot-splash"');
    const rootAt = indexHtml.indexOf('id="root"');
    expect(splashAt).toBeGreaterThan(-1);
    expect(rootAt).toBeGreaterThan(splashAt);
  });

  it('delays appearance by 300ms, supports dark theme and reduced motion', () => {
    expect(indexHtml).toMatch(/animation:\s*boot-in[^;]*\.3s/);
    expect(indexHtml).toContain('data-boot-theme="dark"');
    expect(indexHtml).toContain("localStorage.getItem('erp-theme')");
    expect(indexHtml).toContain('prefers-reduced-motion');
    expect(indexHtml).toContain('role="status"');
  });

  it('scales the splash, reduces the logo, and centers the larger race car', () => {
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
    const style = document.createElement('style');
    style.textContent = doc.querySelector('style')?.textContent ?? '';
    document.head.appendChild(style);
    const splash = document.createElement('div');
    splash.id = 'boot-splash';
    splash.innerHTML = '<div class="bs-wrap"><div class="bs-logo"></div><div class="bs-car"></div></div>';
    document.body.appendChild(splash);

    const car = splash.querySelector('.bs-car')!;
    expect(getComputedStyle(splash.querySelector('.bs-wrap')!).transform).toMatch(/^scale\(0?\.8\)$/);
    expect(getComputedStyle(splash.querySelector('.bs-logo')!).transform).toMatch(/^scale\(0?\.85\)$/);
    expect(getComputedStyle(car).width).toBe('220px');
    expect(getComputedStyle(car).marginLeft).toBe('-110px');
    style.remove();
  });

  it('starts with the engine-start message in static HTML', () => {
    expect(indexHtml).toContain('시스템 시동을 걸고 있습니다...');
  });
});
