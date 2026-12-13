import type { BasisId } from './api';
import type { DataProvenance, DistributionBand, WeatherConditionTheme } from './domain';
import type { RainInfo } from '../api/rainIntensity';

export type MainTabId = 'today' | 'forecast' | 'compare' | 'story';

export interface MetricDisplayItem {
  label: string;
  valueText: string;
  subText?: string;
  isMissing: boolean;
  highlight?: 'warm' | 'cool' | 'neutral';
}

export interface BottomSheetDetailPayload {
  id: string;
  categoryBadge: string;
  title: string;
  subtitle: string;
  provenance: DataProvenance;
  distribution?: DistributionBand;
  allDistributions?: Record<BasisId, DistributionBand>;
  metrics?: MetricDisplayItem[];
  chartSeries?: {
    type: 'hourly-obs-fcst' | 'yearly-bars' | 'daily-range' | 'battle-bars';
    unit: string;
    points: Array<{
      label: string;
      primaryValue: number | null;
      secondaryValue?: number | null;
      baselineValue?: number | null;
      kind?: 'obs' | 'fcst' | 'stats';
      note?: string;
      stepHours?: number;
      isStepStart?: boolean;
    }>;
  };
  tableRows?: Array<{
    label: string;
    col1: string;
    col2: string;
    col3?: string;
    highlight?: boolean;
  }>;
  explanationTitle?: string;
  explanationBody: string[];
  cautionNote?: string;
}

export interface HeroCardViewModel {
  stationId: string;
  stationName: string;
  theme: WeatherConditionTheme;
  temperatureText: string;
  isTempMissing: boolean;
  conditionLabel: string;
  /** 하늘 상태를 예보에서 빌려 왔을 때 '하늘은 10시 예보' */
  conditionNote?: string;
  /** 지금 기온 숫자(보통 범위 막대용) */
  temperature: number | null;
  /** 관측 시각의 때: 새벽·아침·한낮·오후·저녁 */
  partOfDay: string;
  /** 관측 시각(0~23) */
  observedHour: number | null;
  anomalyHeadline: string;
  anomalySubline: string;
  todayHighText: string;
  todayLowText: string;
  metrics: MetricDisplayItem[];
  distribution: DistributionBand;
  provenance: DataProvenance;
  detail: BottomSheetDetailPayload;
}

export interface StoryCardViewModel {
  id: string;
  badgeText: string;
  kind: 'obs' | 'fcst' | 'mix' | 'stats';
  title: string;
  summary: string;
  highlightValue?: string;
  tags: string[];
  provenance: DataProvenance;
  detail: BottomSheetDetailPayload;
  /** 이야기 종류(서버 규칙). 예: 'R02', 'now-anomaly', 'ytd-rain' */
  ruleId?: string;
  /** 같은 내용인지 가리는 해시(새 이야기 표시) */
  materialHash?: string;
  /** 분포 그래프 재료(퀴즈·넘겨 보기 그림). 서버 후보 값 그대로 */
  dist?: StoryDistChart;
}

export interface StoryDistChart {
  unit: string;
  label: string;
  value: number | null;
  mean: number | null;
  p10: number | null;
  p90: number | null;
  min: number | null;
  minDate: string | null;
  max: number | null;
  maxDate: string | null;
  samples: number | null;
  range: string | null;
}

export interface HourlyTimelineSlotViewModel {
  timeLabel: string;
  hour: number;
  tempText: string;
  tempValue: number | null;
  popText: string;
  popValue: number | null;
  windText: string;
  windDirText?: string;
  conditionIcon: WeatherConditionTheme;
  conditionText: string;
  kind: 'obs' | 'fcst';
  /** 이 칸이 대표하는 시간 간격(1 또는 3시간) */
  stepHours?: number;
  /** 3시간 간격이 시작되는 첫 칸 */
  isStepStart?: boolean;
  /** 날짜가 바뀌는 칸이면 '내일'·'모레'·'11/2' 같은 표시 */
  dayLabel?: string;
  /** 이 칸의 실제 시각(ms). 72시간 그래프를 실제 시간 간격대로 그릴 때 쓴다. */
  timeMs?: number | null;
  /** 시간당 강수량·적설과 기상청 강도 말. 비·눈이 없으면 level 0 */
  rain?: RainInfo;
}

export interface DailyForecastItemViewModel {
  date: string;
  dateLabel: string;
  dayOfWeek: string;
  isToday: boolean;
  minTempText: string;
  maxTempText: string;
  minVal: number | null;
  maxVal: number | null;
  normalMinVal: number | null;
  normalMaxVal: number | null;
  popText: string;
  conditionIcon: WeatherConditionTheme;
  conditionText: string;
  sourceLabel: string;
}
