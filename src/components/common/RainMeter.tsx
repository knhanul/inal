import React from 'react';
import { Umbrella } from 'lucide-react';
import type { RainInfo, RainLevel } from '../../api/rainIntensity';
import { RAIN_SCALE_TEXT, summarizeRainSlots, umbrellaGuideForSlots } from '../../api/rainIntensity';

const BAR_HEIGHTS = [4, 6, 8, 10];

/** 비 세기를 4칸 막대로 보여 준다(약한 비 1칸 … 매우 강한 비 4칸). */
export const RainMeter: React.FC<{ level: RainLevel; snow?: boolean; className?: string }> = ({
  level,
  snow = false,
  className = '',
}) => {
  const max = snow ? 2 : 4;
  return (
    <span aria-hidden="true" className={`inline-flex items-end gap-[2px] ${className}`}>
      {BAR_HEIGHTS.slice(0, max).map((h, i) => (
        <span
          key={i}
          style={{ height: h }}
          className={`w-[3px] rounded-[1px] ${
            i < level ? (level >= 4 ? 'bg-blue-700' : snow ? 'bg-slate-400' : 'bg-sky-500') : 'bg-inal-border'
          }`}
        />
      ))}
    </span>
  );
};

/** 시간 칸 안에 넣는 강수량 + 강도 말. 비가 없는 칸은 높이만 맞춘다. */
export const RainCellText: React.FC<{ rain?: RainInfo; compact?: boolean }> = ({ rain, compact = false }) => {
  if (!rain || rain.level === 0) {
    return (
      <span className="flex flex-col items-center gap-0.5 leading-none" aria-hidden="true">
        <span className="h-[10px]" />
        <span className="text-[9px] text-inal-textSoft">-</span>
        {!compact && <span className="h-[9px]" />}
      </span>
    );
  }
  const label = `${rain.amountText ?? ''} ${rain.intensityText ?? ''}`.trim();
  return (
    <span className="flex flex-col items-center gap-0.5 leading-none" aria-label={label} title={label}>
      <RainMeter level={rain.level} snow={rain.isSnow} />
      <span className="whitespace-nowrap text-[9px] font-bold tabular-nums text-sky-800">{rain.amountShort}</span>
      {!compact && (
        <span className="break-keep text-center text-[9px] font-semibold leading-tight text-sky-700">{rain.intensityText}</span>
      )}
    </span>
  );
};

/** 여러 칸 위에 한 줄 요약('15~17시 비 소식 · 합계 약 22mm · 가장 셀 때 16시 강한 비')과 기준표. */
export const RainSummaryLine: React.FC<{ slots: Array<{ timeLabel: string; rain?: RainInfo }> }> = ({ slots }) => {
  const summary = summarizeRainSlots(slots.map((s) => ({ timeLabel: s.timeLabel, rain: s.rain })));
  if (!summary) return null;
  const anyRain = slots.some((s) => s.rain && s.rain.level > 0 && !s.rain.isSnow);
  return (
    <div className="mb-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2">
      <p className="flex items-center gap-1.5 text-[12px] font-bold leading-snug text-sky-900">
        <Umbrella size={14} aria-hidden="true" className="shrink-0 text-sky-700" />
        <span>{summary.text}</span>
      </p>
      {anyRain && (
        <p className="mt-1 text-[10px] font-medium leading-snug text-sky-800/80">기상청 기준: {RAIN_SCALE_TEXT}</p>
      )}
    </div>
  );
};

/** 옷차림 가이드 옆에 두는 우산 가이드(참고용). 비·눈 칸이 없으면 '우산 필요 없어요'. */
export const UmbrellaGuide: React.FC<{ slots: Array<{ rain?: RainInfo }> }> = ({ slots }) => {
  const text = umbrellaGuideForSlots(slots);
  return (
    <div className="flex items-start gap-1.5 rounded-xl border border-inal-border/70 bg-inal-surfaceSubtle/60 px-2.5 py-2">
      <Umbrella size={14} aria-hidden="true" className={`mt-px shrink-0 ${text ? 'text-sky-700' : 'text-inal-textSoft'}`} />
      <p className="text-[11px] font-medium leading-snug text-inal-text">
        <span className="font-bold">우산 </span>
        {text || '이 시간 동안은 우산이 필요 없어요'}{' '}
        <span className="ml-0.5 rounded bg-white px-1 py-px text-[9px] font-semibold text-inal-textSoft">참고용</span>
      </p>
    </div>
  );
};
