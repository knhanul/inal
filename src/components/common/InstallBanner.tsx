import React from 'react';
import { Download, Share, X } from 'lucide-react';
import { dismissInstallPrompt, isInstallBannerVisible, promptInstall, useInstallPrompt } from '../../lib/installPrompt';

/** 하단 탭 바로 위에 뜨는 '홈 화면에 추가' 안내(설치할 수 있을 때만, 닫으면 7일 동안 안 보임). */
export const InstallBanner: React.FC = () => {
  const install = useInstallPrompt();
  const { mode } = install;
  if (!isInstallBannerVisible(install)) return null;

  return (
    <div
      role="region"
      aria-label="홈 화면에 추가"
      className="fixed inset-x-0 z-30 mx-auto flex w-full max-w-[430px] justify-center px-3"
      style={{ bottom: 'calc(4.5rem + var(--safe-bottom))' }}
    >
      <div className="flex w-full items-center gap-2.5 rounded-2xl border border-inal-border bg-inal-surface px-3 py-2.5 shadow-card">
        <img src="/icons/inal-icon-192.png" alt="" className="h-9 w-9 shrink-0 rounded-xl" />
        <p className="min-w-0 flex-1 text-[12px] leading-snug text-inal-text">
          <strong className="block font-bold">홈 화면에 이날 추가</strong>
          {mode === 'prompt' ? (
            <span className="text-inal-textMuted">앱처럼 바로 열 수 있어요</span>
          ) : (
            <span className="text-inal-textMuted">
              아래 <Share className="inline h-3 w-3 align-[-2px]" aria-label="공유" /> 공유 버튼 → ‘홈 화면에 추가’
            </span>
          )}
        </p>
        {mode === 'prompt' && (
          <button
            type="button"
            onClick={() => {
              void promptInstall();
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-inal-accent px-3 py-1.5 text-xs font-bold text-white"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> 추가
          </button>
        )}
        <button
          type="button"
          onClick={dismissInstallPrompt}
          aria-label="홈 화면 추가 안내 닫기"
          className="touch-target -mr-1 inline-flex shrink-0 items-center justify-center rounded-full text-inal-textSoft"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/** 설정 화면용 한 줄(닫았던 사람도 여기서 다시 추가할 수 있게). */
export const InstallSettingsRow: React.FC = () => {
  const { mode, installed } = useInstallPrompt();
  if (installed) {
    return <p className="text-[11px] text-inal-textMuted">홈 화면에 추가한 앱으로 보고 있어요.</p>;
  }
  if (mode === 'prompt') {
    return (
      <button
        type="button"
        onClick={() => {
          void promptInstall();
        }}
        className="inline-flex items-center gap-1.5 rounded-xl border border-inal-border bg-inal-surfaceSubtle px-3 py-2 text-xs font-bold text-inal-text"
      >
        <Download className="h-4 w-4 text-inal-accent" aria-hidden="true" /> 홈 화면에 이날 추가
      </button>
    );
  }
  if (mode === 'ios') {
    return <p className="text-[11px] text-inal-textMuted">사파리 아래 공유 버튼 → ‘홈 화면에 추가’를 누르면 앱처럼 열 수 있어요.</p>;
  }
  return <p className="text-[11px] text-inal-textMuted">브라우저 메뉴의 ‘홈 화면에 추가’(또는 ‘앱 설치’)로 추가할 수 있어요.</p>;
};
