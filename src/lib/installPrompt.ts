/**
 * '홈 화면에 추가' 안내.
 * - 안드로이드 크롬 등: 브라우저가 보내는 beforeinstallprompt 를 앱이 그리기 전에 잡아 두었다가 버튼을 누르면 띄운다.
 * - 아이폰 사파리: 그런 신호가 없으므로 '공유 → 홈 화면에 추가' 방법을 글로 알려 준다.
 * - 이미 설치해 앱으로 열었거나(standalone), 안내를 닫았으면 보이지 않는다.
 */
import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'inal.installPrompt.dismissedAt.v1';
const DISMISS_DAYS = 7;

type InstallState = {
  /** 'prompt': 버튼으로 설치 창을 띄울 수 있음, 'ios': 방법을 글로 안내, 'none': 보여 줄 것 없음 */
  mode: 'prompt' | 'ios' | 'none';
  dismissed: boolean;
  installed: boolean;
  /** 첫 화면의 위치 안내가 떠 있는 동안에는 설치 안내를 잠시 숨긴다(한 화면에 안내 두 개가 겹치지 않게). */
  held: boolean;
};

let deferred: BeforeInstallPromptEvent | null = null;
let state: InstallState = { mode: 'none', dismissed: false, installed: false, held: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS 사파리
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
  const otherBrowser = /CriOS|FxiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV/i.test(ua);
  return ios && !otherBrowser;
}

function readDismissed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 86400000;
  } catch {
    return false;
  }
}

function set(next: Partial<InstallState>) {
  state = { ...state, ...next };
  emit();
}

/** main.tsx 에서 앱을 그리기 전에 한 번 부른다. */
export function initInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  const installed = isStandalone();
  state = { mode: !installed && isIosSafari() ? 'ios' : 'none', dismissed: readDismissed(), installed, held: false };
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // 브라우저 기본 띠 대신 우리 버튼으로
    deferred = e as BeforeInstallPromptEvent;
    set({ mode: 'prompt' });
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    set({ mode: 'none', installed: true });
  });
}

/** 설치 창을 띄운다. 설치했으면 true. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred;
  deferred = null;
  await ev.prompt();
  const choice = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
  set({ mode: 'none', installed: choice.outcome === 'accepted' || state.installed });
  return choice.outcome === 'accepted';
}

export function dismissInstallPrompt(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* 저장 못 해도 이번 화면에서는 닫음 */
  }
  set({ dismissed: true });
}

/** 다른 안내가 떠 있는 동안 설치 안내를 숨기거나 다시 보이게 한다. */
export function holdInstallPrompt(on: boolean): void {
  if (state.held !== on) set({ held: on });
}

/** 하단 설치 안내 띠가 지금 화면에 보이는지(본문 아래 여백 계산에도 쓴다). */
export function isInstallBannerVisible(s: InstallState): boolean {
  return !s.installed && !s.dismissed && !s.held && s.mode !== 'none';
}

export function useInstallPrompt(): InstallState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state
  );
}
