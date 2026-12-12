import React from 'react';
import type { AreaInfo } from '../../hooks/useStations';

// 받침이 있으면 '은', 없으면 '는'
const eunNeun = (w: string) => {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '은' : '는';
};

/** 고른 지점이 권역 대표가 아닐 때만: 이야기·지난 기록은 대표 지점 관측으로 만든 '○○권 이야기'라는 한 줄 */
export const AreaNote: React.FC<{ area: AreaInfo; className?: string }> = ({ area, className = '' }) => {
  if (!area.usesHub) return null;
  return (
    <p className={'px-1 text-[11px] leading-relaxed text-inal-textMuted ' + className}>
      {area.stationName}
      {eunNeun(area.stationName)} {area.areaName}에 속해요. 이야기와 지난 기록은 {area.hubName} 관측으로 만든 {area.areaName} 이야기예요.
    </p>
  );
};
