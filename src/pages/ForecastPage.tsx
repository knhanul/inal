import React from 'react';
import type { BasisId } from '../types/api';
import type { BottomSheetDetailPayload, HourlyTimelineSlotViewModel } from '../types/viewmodel';
import {
  useRtForecastQuery,
  useRtForecastWindQuery,
  useRtNowQuery,
} from '../hooks/useWeatherQueries';
import {
  mapForecastHoursToTimeline,
  mapForecastDaysToViewModels,
  extractReleaseTime,
  findBasisStat,
  degreeToKoreanWindDir,
  formatTemp,
  formatDiffVsAvg,
  formatWindSpeed,
  isValidNumber,
  MISSING_TEXT,
} from '../api/mappers';
import { DAILY_FROM_YEAR, getStationById } from '../api/endpoints';
import { RAIN_SCALE_TEXT } from '../api/rainIntensity';
import { CardCarousel } from '../components/common/CardCarousel';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { ErrorState } from '../components/common/ErrorState';
import { ForecastCard } from '../components/cards/ForecastCard';
import { Forecast72Chart } from '../components/cards/Forecast72Chart';
import { ComparisonCard } from '../components/cards/ComparisonCard';

/** 상세 표에 붙일 강수량·강도(예: ' · 4mm 비'). 비가 없으면 빈 글자 */
function rainSuffix(s: HourlyTimelineSlotViewModel): string {
  const r = s.rain;
  if (!r || r.level === 0) return '';
  return ` · ${r.amountText} ${r.intensityText}`;
}

interface ForecastPageProps {
  stationId: string;
  basis: BasisId;
  onOpenDetail: (detail: BottomSheetDetailPayload) => void;
}

/** 풍속을 말로(보퍼트 풍력 계급을 줄여 씀). 5m/s 이상은 이 서비스의 강풍 주의 기준. */
function windWord(ws: number | null | undefined): string {
  if (!isValidNumber(ws)) return MISSING_TEXT;
  if (ws < 0.5) return '바람 거의 없음';
  if (ws < 1.6) return '약한 바람';
  if (ws < 5) return '보통 바람';
  if (ws < 9) return '강풍 주의';
  return '아주 센 바람';
}

export const ForecastPage: React.FC<ForecastPageProps> = ({ stationId, onOpenDetail }) => {
  const station = getStationById(stationId);

  const forecastQuery = useRtForecastQuery(stationId, true);
  const windQuery = useRtForecastWindQuery(stationId, true);
  const nowQuery = useRtNowQuery(stationId, true);

  const fcstRaw = forecastQuery.data?.data;
  const releases = fcstRaw?.releases;

  const renderHourlyCards = () => {
    if (forecastQuery.isLoading) {
      return [<LoadingSkeleton key="h-1" label="시간별 예보를 불러오는 중입니다…" />];
    }
    if (forecastQuery.isError || !fcstRaw) {
      return [<ErrorState key="h-err" title="시간별 예보를 불러오지 못했어요" onRetry={() => forecastQuery.refetch()} />];
    }

    const slots12h = mapForecastHoursToTimeline(fcstRaw, 12);
    const slots72h = mapForecastHoursToTimeline(fcstRaw, 0, 72);
    const windHours = windQuery.data?.data.hours || [];
    const ultraBase = extractReleaseTime(releases?.ultra);
    const vilageBase = extractReleaseTime(releases?.vilage);

    const detail12h: BottomSheetDetailPayload = {
      id: `fcst-12h-${stationId}`,
      categoryBadge: '12시간 집중 예보',
      title: `${station.name} 앞으로 12시간 기온·강수·바람`,
      subtitle: '가까운 시간은 초단기예보, 이후 시간은 단기예보를 결합해 보여줍니다.',
      provenance: { kind: 'fcst', sourceName: '기상청 초단기예보 · 단기예보', referenceTime: ultraBase || vilageBase || '최신 발표' },
      chartSeries: {
        type: 'hourly-obs-fcst',
        unit: '℃',
        points: slots12h.map((s) => ({ label: s.timeLabel, primaryValue: s.tempValue, kind: 'fcst' })),
      },
      tableRows: slots12h.map((s) => ({ label: s.timeLabel, col1: s.tempText, col2: `강수 ${s.popText}${rainSuffix(s)}`, col3: `바람 ${s.windText}` })),
      explanationBody: [
        `초단기예보 발표: ${ultraBase || '확인 중'} / 단기예보 발표: ${vilageBase || '확인 중'}`,
      ],
    };

    const detail72h: BottomSheetDetailPayload = {
      id: `fcst-72h-${stationId}`,
      categoryBadge: '72시간 단기예보',
      title: `${station.name} 앞으로 72시간 기온·강수`,
      subtitle: '기상청 단기예보는 모레 24시까지 1시간 간격, 그 뒤는 3시간 간격입니다. 그래프는 실제 시간 간격대로 그립니다.',
      provenance: { kind: 'fcst', sourceName: '기상청 초단기예보 · 단기예보', referenceTime: vilageBase || ultraBase || '최신 발표' },
      chartSeries: {
        type: 'hourly-obs-fcst',
        unit: '℃',
        points: slots72h.map((s) => ({
          label: s.dayLabel ? `${s.dayLabel} ${s.timeLabel}` : s.timeLabel,
          primaryValue: s.tempValue,
          kind: 'fcst' as const,
          stepHours: s.stepHours,
          isStepStart: s.isStepStart,
        })),
      },
      tableRows: slots72h.map((s) => ({
        label: `${s.dayLabel ? `${s.dayLabel} ` : ''}${s.timeLabel}${(s.stepHours ?? 1) >= 3 ? ' (3시간)' : ''}`,
        col1: s.tempText,
        col2: `강수 ${s.popText}${rainSuffix(s)}`,
        col3: `바람 ${s.windText}`,
      })),
      explanationBody: [
        `초단기예보 발표: ${ultraBase || '확인 중'} / 단기예보 발표: ${vilageBase || '확인 중'}`,
        '지금 시각 칸은 초단기예보라 강수확률이 없어서 강수 형태(없음·비 등)로 표시합니다.',
        `강수량은 그 시각 1시간 값이에요. 기상청 기준: ${RAIN_SCALE_TEXT}`,
      ],
    };

    return [
      <ForecastCard
        key="card-12h"
        title={`${station.name} 앞으로 12시간 예보`}
        subtitle="앞으로 12시간의 기온·하늘·비를 한 번에 봐요."
        provenance={{ kind: 'fcst', sourceName: '초단기·단기예보', referenceTime: ultraBase || vilageBase || '' }}
        hourlySlots={slots12h}
        timelineVariant="grid"
        detail={detail12h}
        onOpenDetail={onOpenDetail}
      />,
      <ForecastCard
        key="card-72h"
        title="72시간(3일) 단기예보 흐름"
        subtitle="사흘 흐름은 그래프로 한 번에, 날짜별 3시간 값은 아래에서 골라 봅니다."
        provenance={{ kind: 'fcst', sourceName: '기상청 단기예보', referenceTime: vilageBase || '하루 8회 발표' }}
        hourlyCustom={
          <Forecast72Chart
            slots={slots72h}
            slotTimesMs={slots72h.map((s) => s.timeMs ?? null)}
            stationName={station.name}
          />
        }
        detail={detail72h}
        onOpenDetail={onOpenDetail}
      />,
      <ComparisonCard
        key="card-wind"
        badgeText="바람 예보"
        title={`${station.name} 시간별 바람(풍향·풍속) 예보`}
        summary="풍향·풍속 예보 · 5m/s 이상 강풍 주의"
        provenance={{ kind: 'fcst', sourceName: '기상청 바람 예보', referenceTime: windHours[0]?.base || '', note: '풍속 5m/s 이상은 강풍 주의 구간으로 표시합니다.' }}
        rows={windHours.slice(0, 5).map((w, idx, arr) => {
          const dir = degreeToKoreanWindDir(w.vec) || MISSING_TEXT;
          const hh = w.time ? `${Number(w.time.slice(11, 13))}시` : `+${idx + 1}시간`;
          const src = w.source || '단기예보';
          // 예보 종류는 처음 줄과 종류가 바뀌는 줄에만(줄마다 '초단기예보'가 되풀이되지 않게)
          const showSrc = idx === 0 || (arr[idx - 1].source || '단기예보') !== src;
          return {
            id: `${w.time}-${idx}`,
            title: `${hh} · ${dir}`,
            subtitle: showSrc ? src : undefined,
            primaryText: formatWindSpeed(w.ws),
            secondaryText: windWord(w.ws),
          };
        })}
        detail={detail12h}
        onOpenDetail={onOpenDetail}
      />,
    ];
  };

  const renderDailyCards = () => {
    if (forecastQuery.isLoading) {
      return [<LoadingSkeleton key="d-1" label="10일 일별 예보를 불러오는 중입니다…" />];
    }
    if (forecastQuery.isError || !fcstRaw) {
      return [<ErrorState key="d-err" title="일별 예보를 불러오지 못했어요" onRetry={() => forecastQuery.refetch()} />];
    }

    const dailyItems = mapForecastDaysToViewModels(fcstRaw);
    const firstHalf = dailyItems.slice(0, 5);
    const secondHalf = dailyItems.slice(5, 10);
    const dayMax = nowQuery.data?.data.day?.max;
    const dayMin = nowQuery.data?.data.day?.min;
    const dayMaxCmp = findBasisStat(dayMax?.compare, 'all');
    const dayMinCmp = findBasisStat(dayMin?.compare, 'all');
    // 오늘 최고·최저는 서버가 지난 시각의 실황과 남은 시각의 예보에서 고른다. 이미 지난 값은 '예보'라고 하지 않는다.
    const kindWord = (x?: { kind?: string }) => (x?.kind === 'obs' ? '실황' : '예보');
    // 최고·최저 vs 평균은 일자료 기준이라 서버가 준 기간(예: 1970~2025)을 그대로 쓴다. 없으면 일자료 시작 해부터.
    const dayRange = String(dayMaxCmp?.range || dayMinCmp?.range || `${DAILY_FROM_YEAR}~`);
    const vilageBase = extractReleaseTime(releases?.vilage);
    const midBase = extractReleaseTime(releases?.mid) || extractReleaseTime(releases?.midTa);

    const detail10d: BottomSheetDetailPayload = {
      id: `fcst-10d-${stationId}`,
      categoryBadge: '단기 + 중기 10일 예보',
      title: `${station.name} 일별 최고·최저기온 및 예년 비교`,
      subtitle: '기존 Weather API가 실제 제공하는 일별 예보 기간과 평년 비교값만 표시합니다.',
      provenance: { kind: 'fcst', sourceName: '기상청 단기예보 + 중기예보', referenceTime: midBase || '' },
      tableRows: dailyItems.map((d) => ({
        label: `${d.dateLabel} (${d.dayOfWeek})`,
        col1: `${d.minTempText} / ${d.maxTempText}`,
        col2: `강수 ${d.popText}`,
        highlight: d.isToday,
      })),
      explanationBody: ['단기예보(오늘~3일 후)와 중기예보(4일~10일 후)를 결합하여 보여줍니다.'],
    };

    return [
      <ForecastCard
        key="daily-1-5"
        title={`${station.name} 이번 주 일별 예보 (1~${firstHalf.length}일)`}
        subtitle="일별 최저·최고 · 강수확률 · 예년 대비"
        provenance={{ kind: 'fcst', sourceName: '단기·중기예보 결합', referenceTime: vilageBase || '최신 발표' }}
        dailyItems={firstHalf}
        detail={detail10d}
        onOpenDetail={onOpenDetail}
      />,
      <ForecastCard
        key="daily-6-10"
        title={`${station.name} 중기 일별 예보 (${firstHalf.length + 1}~${firstHalf.length + secondHalf.length}일)`}
        subtitle="다음 주 기온·강수 전망"
        provenance={{ kind: 'fcst', sourceName: '기상청 중기예보', referenceTime: midBase || '하루 2회 발표' }}
        dailyItems={secondHalf}
        detail={detail10d}
        onOpenDetail={onOpenDetail}
      />,
      <ComparisonCard
        key="daily-normal-cmp"
        badgeText="오늘 vs 예년 평균"
        title="오늘 최고·최저기온은 예년 이맘때와 얼마나 다를까요?"
        summary={`오늘 최고·최저 vs ${dayRange} 평균`}
        provenance={{ kind: 'mix', sourceName: '실황·예보 + ASOS 일자료 평균', referenceTime: nowQuery.data?.data.now || '', note: `지난 시각의 실황과 남은 시각의 예보에서 고른 오늘 최고·최저를 ${dayRange}년 ASOS 공식 일자료 평균과 비교합니다.` }}
        rows={[
          {
            id: 'cmp-max-all',
            title: '오늘 최고기온 비교',
            subtitle: `${dayRange} 평균 ${formatTemp(dayMaxCmp?.mean)}`,
            primaryText: `${kindWord(dayMax)} ${formatTemp(dayMax?.value)}`,
            secondaryText: formatDiffVsAvg(dayMaxCmp?.diff),
          },
          {
            id: 'cmp-min-all',
            title: '오늘 최저기온 비교',
            subtitle: `${dayRange} 평균 ${formatTemp(dayMinCmp?.mean)}`,
            primaryText: `${kindWord(dayMin)} ${formatTemp(dayMin?.value)}`,
            secondaryText: formatDiffVsAvg(dayMinCmp?.diff),
          },
        ]}
        detail={detail10d}
        onOpenDetail={onOpenDetail}
      />,
    ];
  };

  // 시간별·일별을 나누던 위쪽 전환 버튼을 없애고 한 줄로 이어 보이게 한다.
  return (
    <div className="space-y-3">
      <CardCarousel
        cardLabels={['12시간', '72시간', '바람', '1~5일', '6~10일', '예년과 비교']}
        ariaLabel="예보 카드 목록"
      >
        {[...renderHourlyCards(), ...renderDailyCards()]}
      </CardCarousel>
    </div>
  );
};
