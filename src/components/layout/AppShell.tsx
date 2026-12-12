import React from 'react';
import { isInstallBannerVisible, useInstallPrompt } from '../../lib/installPrompt';

interface AppShellProps {
  header: React.ReactNode;
  bottomNav: React.ReactNode;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ header, bottomNav, children }) => {
  // 하단 '홈 화면에 추가' 띠가 떠 있으면 그 높이만큼 더 비워 마지막 줄이 가려지지 않게 한다.
  const bannerShown = isInstallBannerVisible(useInstallPrompt());
  return (
    <div className="min-h-[100dvh] w-full bg-[var(--inal-outer-bg)] flex justify-center [overflow-x:clip]">
      <div className="relative flex min-h-[100dvh] w-full min-w-[320px] max-w-[430px] flex-col bg-inal-bg shadow-xl">
        {header}
        <main
          className="flex-1 w-full px-3.5 pt-2 [overflow-x:clip]"
          style={{ paddingBottom: bannerShown ? 'calc(10rem + var(--safe-bottom))' : 'calc(5.25rem + var(--safe-bottom))' }}
        >
          {children}
        </main>
        {bottomNav}
      </div>
    </div>
  );
};
