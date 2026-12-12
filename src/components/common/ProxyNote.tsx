import React from 'react';

export interface UsedProxy {
  station: string;
  name: string;
  reason: string;
}

/** 자기 지점 과거 자료가 짧아 비슷한 지역 기록으로 비교했을 때만 한 줄 안내(출처·표본 같은 근거 상세는 보여 주지 않음). */
export const ProxyNote: React.FC<{ data: unknown; className?: string }> = ({ data, className = '' }) => {
  const p = (data as { usedProxy?: UsedProxy } | null | undefined)?.usedProxy;
  if (!p || !p.reason) return null;
  return <p className={'px-1 text-[11px] leading-relaxed text-inal-textMuted ' + className}>{p.reason}</p>;
};
