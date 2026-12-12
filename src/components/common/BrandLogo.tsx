import React from 'react';

interface BrandLogoProps {
  customLogoUrl?: string;
  compact?: boolean;
}

/** 웹(weather.nuni.co.kr)과 같은 파란 '이날' 로고를 씁니다. */
export const BrandLogo: React.FC<BrandLogoProps> = ({ customLogoUrl, compact = false }) => {
  const src = customLogoUrl || '/brand/inal-logo.svg';
  return (
    <div className="inline-flex items-center gap-2 select-none">
      <img src={src} alt="이날" className="h-7 w-auto object-contain" width={39} height={28} />
      {!compact && (
        <span className="text-[11px] font-semibold tracking-tight text-inal-textMuted">
          이야기가 있는 날씨
        </span>
      )}
    </div>
  );
};
