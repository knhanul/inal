import { useArea } from '../hooks/useStations';
import { AreaNote } from '../components/common/AreaNote';
import React from 'react';
import type { BasisId } from '../types/api';
import type { BottomSheetDetailPayload } from '../types/viewmodel';
import { regionTableHasLong, regionRowDelta, regionDeltaText, signedDelta, type RegionTableRow } from '../lib/regionDelta';
import { BASIS_OPTIONS, DAILY_FROM_YEAR, HUB_IDS, getStationById } from '../api/endpoints';
import {
  useRtRegionsQuery,
  useRtNowQuery,
  useStatsYearlyQuery,
  useStatsRegionQuery,
  useRtLifeQuery,
  useRtRecordsQuery,
  useRtSeasonsQuery,
  useRtStoriesQuery,
} from '../hooks/useWeatherQueries';
import {
  mapApiNowToDomain,
  mapApiStoriesToViewModels,
  formatTemp,
  formatRainfall,
  formatWindSpeed,
  isValidNumber,
  formatDiffVsAvg,
} from '../api/mappers';
import { buildYearlyCompareView } from '../lib/yearlyCompare';
import { CardCarousel } from '../components/common/CardCarousel';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { ErrorState } from '../components/common/ErrorState';
import { ComparisonCard } from '../components/cards/ComparisonCard';
import { RecordCard } from '../components/cards/RecordCard';
import { RainRecordsCard, isRainStory } from '../components/cards/RainRecordsCard';
import { StoryViewer } from '../components/story/StoryViewer';

interface ComparePageProps {
  stationId: string;
  basis: BasisId;
  onChangeBasis: (basis: BasisId) => void;
  onSelectStation: (stationId: string) => void;
  onOpenDetail: (detail: BottomSheetDetailPayload) => void;
}

/** 백분위를 쉬운 말로 바꿔요 */
const pctPhrase = (pct: number): string => {
  const p = Math.round(pct);
  if (p >= 90) return '이맘때로는 아주 따뜻한 편';
  if (p >= 70) return '이맘때로는 따뜻한 편';
  if (p > 30) return '이맘때로는 보통';
  if (p > 10) return '이맘때로는 쌀쌀한 편';
  return '이맘때로는 아주 쌀쌀한 편';
};

/** 겨울(11~3월)에는 '더울까?'를 '덜 추울까?'로, 여름(6~9월)에는 '추울까?'를 '덜 더울까?'로 바꿔요. */
export const seasonalQuestion = (q: string, month = new Date().getMonth() + 1): string => {
  const winter = month >= 11 || month <= 3;
  const summer = month >= 6 && month <= 9;
  if (winter) return q.replace(/평소보다 더울까\?/, '평소보다 덜 추울까?').replace(/이맘때보다 더울까\?/, '이맘때보다 덜 추울까?');
  if (summer) return q.replace(/평소보다 추울까\?/, '평소보다 덜 더울까?');
  return q;
};

/**
 * 질문을 계절에 맞게 바꿨으면 답도 같은 말로 바꿔요(서버가 예전 말로 답해도 맞게).
 * 겨울 '덜 추울까?' → '평소보다 조금 더워요'를 '평소보다 조금 덜 추워요'로, 여름 '덜 더울까?' → '추워요'를 '덜 더워요'로.
 */
export const seasonalAnswer = (question: string, answer: string): string => {
  if (!answer) return answer;
  if (question.includes('덜 추울까')) {
    if (/덜 추워요|더 추워요/.test(answer)) return answer;
    if (answer.includes('더워요')) return answer.replace('더워요', '덜 추워요');
    return answer.replace('추워요', '더 추워요');
  }
  if (question.includes('덜 더울까')) {
    if (/덜 더워요|더 더워요/.test(answer)) return answer;
    if (answer.includes('추워요')) return answer.replace('추워요', '덜 더워요');
    return answer.replace('더워요', '더 더워요');
  }
  return answer;
};

/** 더위 시작 질문은 더위 철(3~9월)에만 보여 줘요(12월에 '올해 더위는 일찍 시작했을까?'가 보이지 않게). */
const inHeatSeason = (month = new Date().getMonth() + 1) => month >= 3 && month <= 9;

/** 숫자 앞에 무엇인지 붙여요: 예보로만 만든 값은 '예보 기온', 실황이 섞이면 '실황+예보 기온'. */
const valueLabel = (kind?: string, unit?: string): string => {
  if (unit !== '℃') return '';
  if (!kind) return '기온 ';
  if (kind === '실황') return '관측 기온 ';
  if (kind === '예보') return '예보 기온 ';
  return '관측·예보 기온 ';
};

const COMPARE_CARD_LABELS = [
  '한눈에 보기',
  '과거 평균 비교',
  '연도별 비교',
  '지역별 비교',
  '생활 속 날씨',
  '비 기록',
  '날씨 기록',
];

export const ComparePage: React.FC<ComparePageProps> = ({
  stationId,
  basis,
  onChangeBasis,
  onSelectStation,
  onOpenDetail,
}) => {
  const station = getStationById(stationId);
  // 권역: 지금 기온·생활 날씨는 고른 지점, 연도별 비교·기록·계절 신호·비 달력(지난 기록)은 권역 대표 지점(처음 8곳)
  const area = useArea(stationId);
  const hubStation = getStationById(area.hubId);

  const regionsQuery = useRtRegionsQuery(true);
  const nowQuery = useRtNowQuery(stationId, true);
  const yearlyQuery = useStatsYearlyQuery(area.hubId, 'avg_temp', true);
  const [yearlyExpanded, setYearlyExpanded] = React.useState(false);
  const regionStatsQuery = useStatsRegionQuery('108,159,184', true);
  const lifeQuery = useRtLifeQuery(stationId, true);
  const recordsQuery = useRtRecordsQuery(area.hubId, true);
  const seasonsQuery = useRtSeasonsQuery(area.hubId, basis, true);
  const storiesQuery = useRtStoriesQuery(area.hubId, true);

  const renderNationalOverviewCard = () => {
    if (regionsQuery.isLoading) return <LoadingSkeleton label="전국 8개 관측지점 현황을 불러오는 중입니다…" />;
    if (regionsQuery.isError || !regionsQuery.data) return <ErrorState title="전국 관측지점 비교를 불러오지 못했어요" onRetry={() => regionsQuery.refetch()} />;

    const raw = regionsQuery.data.data;
    // 지역 비교는 권역 대표 8곳끼리(예전 서버가 전 지점을 보내도 대표만)
    const hubRows = (raw.rows || []).filter((r) => HUB_IDS.includes(String(r.id)));
    const rows = (hubRows.length ? hubRows : raw.rows || []).map((r) => {
      const rAny = r as unknown as {
        temp?: number | null;
        diffs?: Partial<Record<BasisId, number | null>>;
        means?: Partial<Record<BasisId, number | null>>;
        pcts?: Partial<Record<BasisId, number | null>>;
      };
      const taVal = isValidNumber(r.ta) ? r.ta : isValidNumber(rAny.temp) ? rAny.temp : null;
      const diffVal = isValidNumber(r.diff)
        ? r.diff
        : isValidNumber(rAny.diffs?.[basis])
        ? rAny.diffs![basis]!
        : isValidNumber(rAny.diffs?.all)
        ? rAny.diffs!.all!
        : null;
      const meanVal = isValidNumber(rAny.means?.[basis]) ? rAny.means![basis]! : isValidNumber(rAny.means?.all) ? rAny.means!.all! : null;
      const pctVal = isValidNumber(rAny.pcts?.[basis]) ? rAny.pcts![basis]! : isValidNumber(r.percentile) ? r.percentile : null;
      return {
        ...r,
        ta: taVal,
        diff: diffVal,
        mean: meanVal,
        pct: pctVal,
      };
    });
    const validTempRows = rows.filter((r) => isValidNumber(r.ta));
    const computedMax = validTempRows.length > 0 ? [...validTempRows].sort((a, b) => (b.ta ?? 0) - (a.ta ?? 0))[0] : undefined;
    const computedMin = validTempRows.length > 0 ? [...validTempRows].sort((a, b) => (a.ta ?? 0) - (b.ta ?? 0))[0] : undefined;
    const maxTaName = raw.rankings?.maxTa?.name || computedMax?.name || '제주';
    const minTaName = raw.rankings?.minTa?.name || computedMin?.name || '인천';
    const refTime = raw.asOf || raw.time || '최신 정시';

    return (
      <ComparisonCard
        badgeText="한눈에 보기"
        title={`지금 전국은 · ${maxTaName} 가장 따뜻 · ${minTaName} 가장 선선`}
        summary="따뜻한 곳부터 8개 지점 · 누르면 그 지역으로 바뀌어요"
        provenance={{ kind: 'obs', sourceName: '기상청 초단기실황 · ASOS 8대 지점', referenceTime: refTime, note: '같은 실황 시각 기준. 지점을 누르면 해당 지역으로 전환됩니다.' }}
        rows={[...rows]
          .sort((a, b) => (isValidNumber(b.ta) ? b.ta! : -999) - (isValidNumber(a.ta) ? a.ta! : -999))
          .map((r) => ({
          id: String(r.id),
          title: r.name,
          subtitle:
            r.summary ||
            (isValidNumber(r.mean)
              ? `이맘때 평균 ${formatTemp(r.mean)}${isValidNumber(r.pct) ? ` · ${pctPhrase(r.pct!)}` : ''}`
              : `습도 ${r.hm ?? '-'}% · 풍속 ${formatWindSpeed(r.ws)}`),
          primaryText: formatTemp(r.ta),
          secondaryText: isValidNumber(r.diff) ? `평소 ${formatTemp(r.diff, true)}` : undefined,
          badgeText: String(r.id) === stationId ? '현재 선택' : String(r.id) === area.hubId ? `내 권역(${area.areaName})` : undefined,
          onSelect: () => onSelectStation(String(r.id)),
        }))}
        detail={{
          id: 'compare-national-all',
          categoryBadge: '전국 8대 관측지점',
          title: '전국 관측지점 실시간 기온 및 과거 평균 대비 편차',
          subtitle: raw.note || '같은 실황 시각 기준 8개 지점 비교',
          provenance: { kind: 'obs', sourceName: '기상청 초단기실황 vs ASOS 정시 관측', referenceTime: refTime },
          tableRows: rows.map((r) => ({
            label: r.name,
            col1: formatTemp(r.ta),
            col2: `편차 ${formatTemp(r.diff, true)}`,
            highlight: String(r.id) === area.hubId,
          })),
          explanationBody: ['공통 최신 정시의 지점별 (초단기실황 − 1990~2025 같은 시기·시각 평균) 차이를 계산합니다.'],
        }}
        onOpenDetail={onOpenDetail}
      />
    );
  };

  const renderPastBaselineCard = () => {
    if (nowQuery.isLoading) return <LoadingSkeleton label="과거 평균 비교 데이터를 불러오는 중입니다…" />;
    if (nowQuery.isError || !nowQuery.data) return <ErrorState title="과거 평균 비교를 불러오지 못했어요" onRetry={() => nowQuery.refetch()} />;

    const domain = mapApiNowToDomain(nowQuery.data.data, nowQuery.data.isDevFallback);
    const activeDist = domain.distributions[basis];
    const basisMeta = BASIS_OPTIONS.find((b) => b.id === basis)!;

    return (
      <ComparisonCard
        badgeText={basisMeta.label}
        title={`${station.name} 지금 기온의 ${basisMeta.label} 분포 위치`}
        summary={activeDist.summary || `${activeDist.periodLabel} 같은 시기·시각 평균 대비 ${formatTemp(activeDist.diff, true)} 차이입니다.`}
        provenance={{ kind: 'stats', sourceName: `ASOS 정시 관측 (${activeDist.periodLabel})`, referenceTime: `표본 ${activeDist.sampleCount ?? '-'}개` }}
        metrics={[
          { label: `${basisMeta.label} 평균`, valueText: formatTemp(activeDist.mean), subText: formatDiffVsAvg(activeDist.diff), isMissing: !isValidNumber(activeDist.mean), highlight: 'warm' },
          { label: '보통 범위', valueText: isValidNumber(activeDist.p10) && isValidNumber(activeDist.p90) ? `${activeDist.p10}~${activeDist.p90}℃` : '자료 없음', isMissing: !isValidNumber(activeDist.p10) },
          { label: '역대 순위', valueText: isValidNumber(activeDist.rank) ? (isValidNumber(activeDist.sampleCount) ? `${activeDist.sampleCount}개 중 따뜻한 쪽 ${activeDist.rank}위` : `따뜻한 쪽 ${activeDist.rank}위`) : '자료 없음', isMissing: !isValidNumber(activeDist.rank) },
        ]}
        detail={{
          id: `compare-dist-${stationId}-${basis}`,
          categoryBadge: `${basisMeta.label} 분포`,
          title: `${station.name} 같은 시기·시각 분포에서 지금 위치`,
          subtitle: `${activeDist.periodLabel} 정시 관측과 보통 범위 비교`,
          provenance: { kind: 'stats', sourceName: '기상청 ASOS 시간자료', referenceTime: activeDist.periodLabel },
          distribution: activeDist,
          explanationBody: ['따뜻한 정도와 순위는 비교할 기록이 60개 이상일 때만 계산해요.'],
        }}
        onOpenDetail={onOpenDetail}
      />
    );
  };

  const renderYearlyCompareCard = () => {
    if (yearlyQuery.isLoading) return <LoadingSkeleton label="연도별 같은 기간 기온을 불러오는 중입니다…" />;
    if (yearlyQuery.isError || !yearlyQuery.data) return <ErrorState title="연도별 비교 데이터를 불러오지 못했어요" onRetry={() => yearlyQuery.refetch()} />;

    const raw = yearlyQuery.data.data;
    const view = buildYearlyCompareView(raw, basis, hubStation.name, yearlyExpanded);
    // 서버는 끝난 달(예: 12월에는 11월)로 비교한다. 이번 달이 아니면 '지난달'이라고 밝혀 12월에 '11월'이 뜬 이유를 알 수 있게.
    const pm = /^(\d{1,2})월$/.exec(view.periodLabel);
    const nowMonth = new Date().getMonth() + 1;
    const isLastMonth = pm !== null && Number(pm[1]) === (nowMonth === 1 ? 12 : nowMonth - 1);
    const yearlyTitle = isLastMonth ? view.title.replace(` ${view.periodLabel} `, ` 지난달(${view.periodLabel}) `) : view.title;
    const yearlySummary = isLastMonth ? `이번 달은 아직 끝나지 않아 지난달 한 달로 비교해요. ${view.summary}` : view.summary;

    return (
      <ComparisonCard
        badgeText="연도별 비교"
        title={yearlyTitle}
        summary={yearlySummary}
        provenance={{ kind: 'stats', sourceName: raw.source || '기상청 ASOS 공식 일자료', referenceTime: view.fromYear && view.toYear ? `${view.fromYear}~${view.toYear}` : '', isDevFallback: yearlyQuery.data.isDevFallback }}
        rows={view.shown.map((r) => ({
          id: String(r.year),
          title: `${r.year}년`,
          subtitle: r.obs != null && r.days != null && r.obs < r.days ? '일부 날짜 자료 없음' : undefined,
          primaryText: formatTemp(r.value),
        }))}
      >
        {(view.deltaLine || view.decadeLine) && (
          <div className="space-y-1 rounded-xl border border-inal-border bg-inal-surfaceSubtle/60 px-3 py-2" data-testid="yearly-decades">
            {view.deltaLine && (
              <p className="break-keep text-[11px] font-bold leading-snug text-inal-text">
                {view.deltaLine}
              </p>
            )}
            {view.decadeLine && (
              <p className="break-keep text-[10px] font-medium leading-snug tabular-nums text-inal-textMuted">
                10년 평균 · {view.decadeLine}
              </p>
            )}
          </div>
        )}
        {view.rows.length > 5 && (
          <button
            type="button"
            onClick={() => setYearlyExpanded((v) => !v)}
            aria-expanded={yearlyExpanded}
            className="touch-target flex w-full items-center justify-center rounded-xl border border-inal-border bg-white px-3 py-2 text-[11px] font-bold text-inal-text"
          >
            {yearlyExpanded ? '최근 5개 해만 보기' : `${view.fromYear}~${view.toYear}년 전체 ${view.rows.length}개 해 보기`}
          </button>
        )}
      </ComparisonCard>
    );
  };

  const renderRegionStatsCard = () => {
    if (regionStatsQuery.isLoading) return <LoadingSkeleton label="지역별 기후 변화 비교표를 불러오는 중입니다…" />;
    if (regionStatsQuery.isError || !regionStatsQuery.data) return <ErrorState title="지역별 비교 데이터를 불러오지 못했어요" onRetry={() => regionStatsQuery.refetch()} />;

    const raw = regionStatsQuery.data.data;
    const rawAny = raw as unknown as {
      fromYear?: number;
      toYear?: number;
      metrics?: Array<{
        metric?: { id?: string; label?: string; unit?: string };
        commonYears?: number[];
        stations?: Array<{
          station_id: string;
          mean?: number | null;
          delta?: { delta?: number | null; baseline?: { label?: string; from?: number; to?: number }; recent?: { mean?: number | null; from?: number; to?: number } };
          /** 선택한 연도 범위에서 가장 이른 기준 연대(보통 1970년대) 대비. 옛 서버 응답에는 없다. */
          deltaLong?: { delta?: number | null; baseline?: { label?: string; from?: number; to?: number }; recent?: { mean?: number | null; from?: number; to?: number } };
        }>;
      }>;
    };
    // 평균은 일자료 첫해(1970)부터의 공통 연도 평균. 변화량은 서버가 정한 '가장 이른 기준 연대'(deltaLong, 보통 1970년대) 대비 최근 10년을 크게,
    // 예전 기준 1990년대 대비(delta)는 기간이 다를 때만 작게 덧붙인다. 이름·기간은 서버 응답에서 읽어 그대로 적는다(고정 문구 금지).
    const longStation = rawAny.metrics?.[0]?.stations?.find((st) => st.deltaLong?.baseline);
    const firstDelta = (longStation ? longStation.deltaLong : undefined) ?? rawAny.metrics?.[0]?.stations?.find((st) => st.delta?.baseline)?.delta;
    const legacyLabel = rawAny.metrics?.[0]?.stations?.find((st) => st.delta?.baseline)?.delta?.baseline?.label || '1990년대';
    const deltaBaseLabel = firstDelta?.baseline?.label || '1990년대';
    const deltaBaseRange = firstDelta?.baseline?.from && firstDelta?.baseline?.to ? `${firstDelta.baseline.from}~${firstDelta.baseline.to}` : '1990~1999';
    const deltaRecentRange = firstDelta?.recent?.from && firstDelta?.recent?.to ? `${firstDelta.recent.from}~${firstDelta.recent.to}` : '최근 10년';
    const commonYears = rawAny.metrics?.[0]?.commonYears;
    const commonRange = commonYears && commonYears.length ? `${commonYears[0]}~${commonYears[commonYears.length - 1]}년` : `${rawAny.fromYear ?? DAILY_FROM_YEAR}년~`;
    const tableRows = raw.table?.rows || [];
    const hasLong = regionTableHasLong(tableRows as RegionTableRow[]);
    const sgn = (v: unknown, unit: unknown) => (isValidNumber(v) ? `${v > 0 ? '+' : ''}${v}${unit ?? ''}` : '-');
    const dOpts = { hasLong, fallbackBase: deltaBaseLabel, legacyLabel };
    const mappedRows =
      tableRows.length > 0
        ? tableRows.map((r, idx) => ({
            id: `reg-row-${idx}`,
            title: String(r.metric || `항목 ${idx + 1}`),
            subtitle: `부산 ${r.m159 ?? '-'}${r.unit ?? ''} (${deltaBaseLabel} 대비 ${signedDelta(regionRowDelta(r, '159', dOpts).value, String(r.unit ?? ''))}) · 제주 ${r.m184 ?? '-'}${r.unit ?? ''} (${signedDelta(regionRowDelta(r, '184', dOpts).value, String(r.unit ?? ''))})`,
            primaryText: `서울 ${r.m108 ?? '-'}${r.unit ?? ''}`,
            secondaryText: regionDeltaText(regionRowDelta(r, '108', dOpts), String(r.unit ?? ''), legacyLabel),
          }))
        : (rawAny.metrics || []).slice(0, 5).map((m, idx) => {
            const unit = m.metric?.unit || '';
            const findStn = (sid: string) => m.stations?.find((s) => s.station_id === sid);
            const s108 = findStn('108');
            const s159 = findStn('159');
            const s184 = findStn('184');
            const fmtVal = (s: typeof s108) => {
              const v = s?.delta?.recent?.mean ?? s?.mean;
              return isValidNumber(v) ? `${Math.round(v * 10) / 10}${unit}` : '-';
            };
            const fmtDelta = (s: typeof s108) => {
              const d = s?.deltaLong?.delta ?? s?.delta?.delta;
              if (!isValidNumber(d)) return '-';
              const r = Math.round(d * 10) / 10;
              return `${r > 0 ? '+' : ''}${r}${unit}`;
            };
            return {
              id: m.metric?.id || `reg-m-${idx}`,
              title: m.metric?.label || `항목 ${idx + 1}`,
              subtitle: `부산 ${fmtVal(s159)} (${deltaBaseLabel} 대비 ${fmtDelta(s159)}) · 제주 ${fmtVal(s184)} (${fmtDelta(s184)})`,
              primaryText: `서울 ${fmtVal(s108)}`,
              secondaryText: `${deltaBaseLabel} 대비 ${fmtDelta(s108)}${s108?.deltaLong && deltaBaseLabel !== legacyLabel && isValidNumber(s108.delta?.delta) ? ` (${legacyLabel} 대비 ${sgn(Math.round((s108.delta?.delta as number) * 10) / 10, unit)})` : ''}`,
            };
          });

    return (
      <ComparisonCard
        badgeText="지역별 비교"
        title={`서울 · 부산 · 제주 — ${commonRange} 평균과 ${deltaBaseLabel} 대비 변화`}
        summary={`평균은 ${commonRange} 공통 연도 · 변화는 ${deltaBaseRange}년 → ${deltaRecentRange}년 비교`}
        provenance={{ kind: 'stats', sourceName: raw.source || 'ASOS 공식 일자료', referenceTime: commonRange }}
        rows={mappedRows}
        onOpenDetail={onOpenDetail}
      />
    );
  };

  const renderLifeWeatherCard = () => {
    if (lifeQuery.isLoading) return <LoadingSkeleton label="생활 속 날씨 지수를 불러오는 중입니다…" />;
    if (lifeQuery.isError || !lifeQuery.data) return <ErrorState title="생활 속 날씨를 불러오지 못했어요" onRetry={() => lifeQuery.refetch()} />;

    const raw = lifeQuery.data.data;
    const items = (raw.items || []).filter((item) => item.id !== 'heat-start' || inHeatSeason());

    return (
      <ComparisonCard
        badgeText="생활 속 날씨"
        title={`${station.name} 오늘·내일 생활 속 날씨와 활동 지수`}
        summary="출퇴근·산책·외출 시간대 체감"
        provenance={{ kind: 'mix', sourceName: '초단기실황 + 단기예보', referenceTime: raw.now || '최신 발표', note: '실황과 단기예보를 결합한 생활 규칙입니다. 공식 체감온도 지수가 아닙니다.' }}
        rows={items.map((item) => {
          const itemAny = item as unknown as {
            q?: string;
            answer?: string;
            value?: number | string | null;
            unit?: string;
            kind?: string;
            basis?: string;
            diffLevel?: { phrase?: string };
          };
          const title = seasonalQuestion(item.name || itemAny.q || '생활 날씨');
          return {
            id: item.id,
            title,
            subtitle: item.comment || (itemAny.answer ? seasonalAnswer(title, itemAny.answer) : '') || itemAny.basis || '',
            primaryText: item.level || (itemAny.diffLevel?.phrase ? seasonalAnswer(title, itemAny.diffLevel.phrase) : '-'),
            secondaryText:
              item.valueText ||
              (itemAny.value !== undefined && itemAny.value !== null
                ? `${valueLabel(itemAny.kind, itemAny.unit)}${typeof itemAny.value === 'number' ? Math.round(itemAny.value * 10) / 10 : itemAny.value}${itemAny.unit || ''}`
                : undefined),
          };
        })}
        onOpenDetail={onOpenDetail}
      />
    );
  };

  const rainStories = React.useMemo(
    () => mapApiStoriesToViewModels(storiesQuery.data?.data, storiesQuery.data?.isDevFallback).filter(isRainStory),
    [storiesQuery.data]
  );
  const [rainViewer, setRainViewer] = React.useState<number | null>(null);

  const renderRainRecordsCard = () => {
    if (storiesQuery.isLoading) return <LoadingSkeleton label="최근 30일 비 기록을 불러오는 중입니다…" />;
    const days = storiesQuery.data?.data.rainCalendar?.days || [];
    if (storiesQuery.isError && !days.length) return <ErrorState title="비 기록을 불러오지 못했어요" onRetry={() => storiesQuery.refetch()} />;
    const r1 = recordsQuery.data?.data.rain1h;
    return (
      <RainRecordsCard
        stationName={hubStation.name}
        days={days}
        rain1h={r1 ? { value: r1.value, historicalMax: r1.historicalMax, date: r1.date } : null}
        rainStories={rainStories}
        onOpenStory={(i) => setRainViewer(i)}
      />
    );
  };

  const renderRecordsAndSeasonsCard = () => {
    if (recordsQuery.isLoading || seasonsQuery.isLoading) return <LoadingSkeleton label="기상 기록과 계절 신호를 불러오는 중입니다…" />;
    if (recordsQuery.isError || !recordsQuery.data) return <ErrorState title="날씨 기록을 불러오지 못했어요" onRetry={() => recordsQuery.refetch()} />;

    const recRaw = recordsQuery.data.data;
    const events = seasonsQuery.data?.data.events || [];
    const cal = recRaw.rainCalendar30d;

    const mappedRecDays = (recRaw.days || []).flatMap((d, idx) => {
      const dAny = d as unknown as {
        kind?: string;
        max?: number | null;
        min?: number | null;
        periods?: Array<{
          id: string;
          recMax?: { value?: number | null; date?: string };
          recMin?: { value?: number | null; date?: string };
        }>;
      };
      if (d.title && d.unit !== undefined) {
        return [
          {
            id: d.id || `rec-${idx}`,
            title: d.title,
            valueText: `${d.value ?? '-'}${d.unit}`,
            dateText: d.date,
            subNote: d.note,
          },
        ];
      }
      const p = dAny.periods?.find((x) => x.id === basis) || dAny.periods?.[0];
      if (!p) return [];
      const out = [];
      if (idx === 0 && p.recMax?.value !== undefined) {
        out.push({
          id: `rec-max-${d.date}`,
          title: '이맘때 역대 최고기온',
          valueText: formatTemp(p.recMax.value),
          dateText: p.recMax.date || d.date,
          subNote: isValidNumber(dAny.max) ? `오늘 예보 최고 ${formatTemp(dAny.max)}` : undefined,
        });
      }
      if (idx === 0 && p.recMin?.value !== undefined) {
        out.push({
          id: `rec-min-${d.date}`,
          title: '이맘때 역대 최저기온',
          valueText: formatTemp(p.recMin.value),
          dateText: p.recMin.date || d.date,
          subNote: isValidNumber(dAny.min) ? `오늘 예보 최저 ${formatTemp(dAny.min)}` : undefined,
        });
      }
      return out;
    });

    const mappedEvents = events.slice(0, 3).map((ev) => {
      const evAny = ev as unknown as {
        label?: string;
        current?: { date?: string | null; value?: number | null };
        periods?: Array<{ id: string; range?: string; hitSeasons?: number; completeSeasons?: number }>;
      };
      const p = evAny.periods?.find((x) => x.id === basis) || evAny.periods?.[0];
      const titleText = ev.name || evAny.label || ev.id;
      const actualText = ev.actualDate || evAny.current?.date || '아직 미발생';
      const dateText = ev.historicalAvgDate
        ? `평균 ${ev.historicalAvgDate}`
        : p?.hitSeasons !== undefined && p?.completeSeasons !== undefined
        ? `${p.range || '기준'} 중 ${p.hitSeasons}/${p.completeSeasons}해 발생`
        : '';
      const subText =
        ev.status ||
        (isValidNumber(evAny.current?.value) ? `관측값 ${evAny.current!.value}℃` : undefined);
      return {
        id: ev.id,
        title: `계절 신호 · ${titleText}`,
        valueText: actualText,
        dateText,
        subNote: subText,
      };
    });

    const recordItems = [...mappedRecDays, ...mappedEvents];
    // 기록을 찾은 기간은 서버가 준 값 그대로(일자료라 보통 1970~)
    const recordRange = (() => {
      for (const d of recRaw.days || []) {
        const ps = (d as unknown as { periods?: Array<{ id: string; range?: string }> }).periods;
        const p = ps?.find((x) => x.id === basis) || ps?.[0];
        if (p?.range) return p.range;
      }
      return '';
    })();

    return (
      <RecordCard
        // 30일 비 요약이 없을 때 제목에 '30일 비 달력'을 넣지 않는다(달력은 '비 기록' 카드에 따로 있음).
        title={`${hubStation.name} 날씨 기록 · 계절 신호${cal ? ' · 최근 30일 비' : ''}`}
        subtitle={cal ? '역대 극값 · 계절 신호 · 최근 30일 강수' : '역대 극값 · 계절 신호'}
        provenance={{ kind: 'stats', sourceName: `기상청 ASOS 공식 일자료 (${recordRange || `${DAILY_FROM_YEAR}~`})`, referenceTime: '어제까지 집계', note: '극값·계절 신호는 ASOS 공식 일자료 기준입니다.' }}
        records={recordItems}
        rainCalendarSummary={
          cal
            ? {
                rainyDays: cal.rainyDays,
                dryDays: cal.dryDays,
                missingDays: cal.missingDays,
                totalMmText: formatRainfall(cal.totalMm),
                lastRainText: cal.lastRainDate ? `마지막 비 ${cal.lastRainDate}` : `${cal.dryStreakDays}일째 비 없음`,
              }
            : undefined
        }
        onOpenDetail={onOpenDetail}
      />
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-inal-border bg-inal-surface px-3 py-2 shadow-sm">
        <span className="text-[11px] font-bold text-inal-textMuted">비교 기준</span>
        <div className="flex items-center gap-1" role="group" aria-label="과거 비교 기준 기간 선택">
          {BASIS_OPTIONS.map((opt) => {
            const active = basis === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeBasis(opt.id)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                  active ? 'bg-inal-accent text-white shadow-sm' : 'bg-inal-surfaceSubtle text-inal-textMuted hover:text-inal-text'
                }`}
              >
                {opt.id === 'all' ? '전체' : opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <details className="px-1 text-[10px] leading-snug text-inal-textSoft" data-testid="basis-note">
        <summary className="cursor-pointer list-none font-bold text-inal-textMuted">ⓘ '전체'는 언제부터인가요?</summary>
        <p className="mt-1">
          일자료 {DAILY_FROM_YEAR}년~, 시간자료 1990년~. 연도별·지역별 비교, 최고·최저 기록, 같은 날짜, 계절 신호는 일자료로, 한눈에 보기와 과거 평균 비교는 시간자료로 봐요.
        </p>
      </details>

      <AreaNote area={area} />

      <CardCarousel cardLabels={COMPARE_CARD_LABELS} ariaLabel="과거 및 지역 비교 카드 목록">
        {[
          renderNationalOverviewCard(),
          renderPastBaselineCard(),
          renderYearlyCompareCard(),
          renderRegionStatsCard(),
          renderLifeWeatherCard(),
          renderRainRecordsCard(),
          renderRecordsAndSeasonsCard(),
        ]}
      </CardCarousel>
      {rainViewer !== null && rainStories.length > 0 && (
        <StoryViewer
          stories={rainStories}
          startIndex={rainViewer}
          stationId={area.hubId}
          stationName={hubStation.name}
          onClose={() => setRainViewer(null)}
        />
      )}
    </div>
  );
};
