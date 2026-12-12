import React from 'react';
import { Umbrella } from 'lucide-react';
import type { HeroCardViewModel, BottomSheetDetailPayload } from '../../types/viewmodel';
import type { DistributionBand } from '../../types/domain';
import { WeatherIcon } from '../common/WeatherIcon';
import { WeatherMetric } from '../common/WeatherMetric';
import { DataSourceLabel } from '../common/DataSourceLabel';
import { MISSING_TEXT, formatTemp, isValidNumber } from '../../api/mappers';

interface WeatherHeroCardProps {
  vm: HeroCardViewModel;
  onOpenDetail: (detail: BottomSheetDetailPayload) => void;
  /** 오늘 남은 시간 비 요약('오늘 15~17시 비 소식 · …' 또는 '오늘은 비 소식이 없어요') */
  rainToday?: { text: string; guide: string | null; wet: boolean } | null;
}

/** 시간대·날씨에 따라 바뀌는 카드 배경(밝은 톤 안에서만 바꿔 글자 대비를 지킴) */
function heroBackground(theme: HeroCardViewModel['theme'], hour: number | null): string {
  const evening = hour !== null && hour >= 16 && hour < 20;
  const dawn = hour !== null && hour >= 5 && hour < 8;
  if (theme === 'rain') return 'bg-gradient-to-br from-[#D6E6FB] via-[#EAF2FD] to-white border-sky-200/90';
  if (theme === 'snow') return 'bg-gradient-to-br from-[#E2F1F8] via-[#F2F8FC] to-white border-cyan-200/90';
  if (theme === 'cloudy') return 'bg-gradient-to-br from-[#E3E9F2] via-[#F1F4F9] to-white border-slate-200/90';
  if (theme === 'night') return 'bg-gradient-to-br from-[#D9DEF2] via-[#ECEEF8] to-white border-indigo-200/80';
  if (evening) return 'bg-gradient-to-br from-[#FFE7D1] via-[#FFF4EA] to-white border-orange-200/80';
  if (dawn) return 'bg-gradient-to-br from-[#E6E4F7] via-[#F3F1FB] to-white border-violet-200/80';
  return 'bg-gradient-to-br from-[#DCEEFF] via-[#F2F8FF] to-[#FFF8E1] border-sky-200/80';
}

/** 웹 첫 화면과 같은 '보통 범위' 막대: 양 끝 = 가장 낮았던·높았던 값, 띠 = 열 번 중 여덟 번이 드는 범위, 세로선 = 평균, 점 = 지금 */
const NormalRangeBar: React.FC<{ dist: DistributionBand; value: number }> = ({ dist, value }) => {
  const { min, max, p10, p90, mean } = dist;
  if (!isValidNumber(min) || !isValidNumber(max) || max <= min) return null;
  const lo = Math.min(min, value);
  const hi = Math.max(max, value);
  const pos = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  const hasBand = isValidNumber(p10) && isValidNumber(p90) && p90 > p10;
  return (
    <div className="mt-3" aria-label={`과거 같은 시기 이 시각 기온 분포에서 지금 ${formatTemp(value)}의 위치`}>
      <div className="relative h-2.5 rounded-full bg-white/80 ring-1 ring-inal-border">
        {hasBand && (
          <i
            className="absolute inset-y-0 rounded-full bg-sky-200"
            style={{ left: `${pos(p10)}%`, width: `${pos(p90) - pos(p10)}%` }}
          />
        )}
        {isValidNumber(mean) && (
          <i className="absolute -inset-y-0.5 w-0.5 rounded bg-inal-textMuted" style={{ left: `${pos(mean)}%` }} />
        )}
        <b
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-inal-accent shadow"
          style={{ left: `${pos(value)}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-start justify-between gap-2 text-[10px] leading-tight text-inal-textMuted tabular-nums">
        <span>
          {formatTemp(min)}
          {dist.minYear ? <small className="ml-0.5 text-inal-textSoft">{dist.minYear}</small> : null}
        </span>
        <span className="flex items-center gap-2">
          {hasBand && (
            <span className="inline-flex items-center gap-1">
              <i className="inline-block h-2 w-3 rounded-sm bg-sky-200" aria-hidden="true" />
              보통 범위
            </span>
          )}
          {isValidNumber(mean) && (
            <span className="inline-flex items-center gap-1">
              <i className="inline-block h-2.5 w-0.5 rounded bg-inal-textMuted" aria-hidden="true" />
              평균 {formatTemp(mean)}
            </span>
          )}
        </span>
        <span>
          {formatTemp(max)}
          {dist.maxYear ? <small className="ml-0.5 text-inal-textSoft">{dist.maxYear}</small> : null}
        </span>
      </div>
    </div>
  );
};

export const WeatherHeroCard: React.FC<WeatherHeroCardProps> = ({ vm, onOpenDetail, rainToday }) => {
  const dist = vm.distribution;
  const bg = heroBackground(vm.theme, vm.observedHour);

  return (
    <article className={`flex flex-col rounded-card border ${bg} p-5 shadow-card`}>
      <div className="flex items-center justify-between gap-2">
        <DataSourceLabel provenance={vm.provenance} compact />
        {vm.conditionLabel && (
          <span className="shrink-0 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-inal-text">
            {vm.conditionLabel}
            {vm.conditionNote && <span className="ml-1 font-medium text-inal-textSoft">· {vm.conditionNote}</span>}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span
          className={`font-extrabold tracking-tight tabular-nums ${
            vm.isTempMissing ? 'text-2xl text-inal-textMuted' : 'text-[52px] leading-none text-inal-text'
          }`}
        >
          {vm.temperatureText}
        </span>
        {/* 자료가 없을 때 해 아이콘이 떠서 '맑음'으로 읽히지 않게 아이콘을 빼 둔다 */}
        {!vm.isTempMissing && <WeatherIcon condition={vm.theme} size="xl" label={vm.conditionLabel || undefined} />}
      </div>

      <button
        type="button"
        onClick={() => onOpenDetail(vm.detail)}
        className="mt-2 text-left text-[20px] font-extrabold leading-snug tracking-tight text-inal-text"
      >
        {vm.anomalyHeadline}
      </button>
      {vm.todayLowText === MISSING_TEXT && vm.todayHighText === MISSING_TEXT ? (
        <p className="mt-1 text-xs font-medium text-inal-textMuted">오늘 최저·최고 기온 자료가 아직 없어요.</p>
      ) : (
        <p className="mt-1 text-xs font-medium text-inal-textMuted tabular-nums">
          오늘 최저 <strong className="font-bold text-sky-700">{vm.todayLowText}</strong>
          <span aria-hidden="true" className="mx-1.5 text-inal-border">/</span>
          최고 <strong className="font-bold text-rose-600">{vm.todayHighText}</strong>
        </p>
      )}

      {isValidNumber(vm.temperature) && <NormalRangeBar dist={dist} value={vm.temperature} />}

      <div className="mt-3.5 grid grid-cols-3 gap-2">
        {vm.metrics.map((m) => (
          <WeatherMetric key={m.label} metric={m} compact />
        ))}
      </div>

      {rainToday && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-xl px-3 py-2 ${
            rainToday.wet ? 'border border-sky-200 bg-sky-50/80' : 'bg-white/70'
          }`}
        >
          <Umbrella size={15} aria-hidden="true" className={`mt-0.5 shrink-0 ${rainToday.wet ? 'text-sky-700' : 'text-inal-textSoft'}`} />
          <p className="text-[12px] leading-snug text-inal-text">
            <strong className="font-bold">{rainToday.text}</strong>
            {rainToday.guide && <span className="block text-[11px] text-inal-textMuted">{rainToday.guide}</span>}
          </p>
        </div>
      )}
    </article>
  );
};
