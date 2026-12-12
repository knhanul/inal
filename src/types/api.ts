export type BasisId = 'all' | 'r10' | 'r5';

export interface ApiStationRef {
  id: string;
  name: string;
}

export interface ApiPeriodMeta {
  fromYear?: number;
  toYear?: number;
  from?: number;
  to?: number;
  count: number;
  label?: string;
}

export interface ApiBasisStat {
  id?: BasisId | string;
  range?: string;
  period?: string;
  mean: number | null;
  diff: number | null;
  p10?: number | null;
  p25?: number | null;
  p50?: number | null;
  p75?: number | null;
  p90?: number | null;
  percentile?: number | null;
  zscore?: number | null;
  rank?: number | null;
  rankHigh?: number | null;
  rankLow?: number | null;
  total?: number | null;
  samples?: number | null;
  sampleCount?: number | null;
  min?: { value: number | null; year?: number; date?: string } | number | null;
  max?: { value: number | null; year?: number; date?: string } | number | null;
  label?: string | null;
  summary?: string | null;
  byBasis?: Partial<Record<BasisId, ApiBasisStat>>;
  r10Mean?: number | null;
  r10Diff?: number | null;
  r5Mean?: number | null;
  r5Diff?: number | null;
}

export type ApiCompareField = ApiBasisStat | ApiBasisStat[] | null | undefined;

export interface ApiRtNowResponse {
  ok: boolean;
  now: string;
  date: string;
  station: ApiStationRef;
  method?: {
    windowDays?: number;
    rule?: string;
    note?: string;
  };
  periods?: ApiPeriodMeta;
  current: {
    time: string;
    hour: number;
    kind: 'obs' | 'fcst' | string;
    source: string;
    freshness?: {
      base?: string;
      ageMinutes?: number | null;
      ageMin?: number | null;
      status?: string;
      state?: string;
      label?: string;
      text?: string;
    };
    values: {
      ta: number | null;
      hm: number | null;
      rn1: number | null;
      ws: number | null;
      vec: number | null;
      windDir: string | null;
      pty: string | null;
      sky?: string | null;
    };
    compare?: {
      ta?: ApiCompareField;
      hm?: ApiCompareField;
      rn?: ApiCompareField;
      ws?: ApiCompareField;
    };
  };
  day?: {
    max?: {
      kind: string;
      source: string;
      base: string;
      value: number | null;
      compare?: ApiCompareField;
    };
    min?: {
      kind: string;
      source: string;
      base: string;
      value: number | null;
      compare?: ApiCompareField;
    };
  };
}

export interface ApiRtTodayHourlyItem {
  hour: number;
  time: string;
  obs: number | null;
  fcst: number | null;
  fcstSource?: string | null;
  fcstBase?: string | null;
  base?: Partial<Record<BasisId, number | null>>;
  compare?: {
    mean: number | null;
    r10Mean?: number | null;
    r5Mean?: number | null;
    p10?: number | null;
    p90?: number | null;
    diff?: number | null;
  } | null;
}

export interface ApiRtTodayOutfitSegment {
  id: string;
  label: string;
  hours: string;
  outer: string;
  inner: string;
  note: string;
  minTa: number | null;
  maxTa: number | null;
}

export interface ApiRtTodayResponse {
  ok: boolean;
  now: string;
  date: string;
  station: ApiStationRef;
  grid?: {
    nx: number;
    ny: number;
    note?: string;
  };
  hourly?: ApiRtTodayHourlyItem[];
  hours?: ApiRtTodayHourlyItem[];
  summary?: {
    headline?: string;
    outfit?: string;
    tempRange?: number | null;
    rainNote?: string | null;
    segments?: ApiRtTodayOutfitSegment[];
  };
}

export interface ApiRtForecastHourItem {
  time: string;
  hour?: number;
  ta: number | null;
  hm: number | null;
  ws: number | null;
  pcp: number | string | null;
  /** 숫자로 읽히는 시간당 강수량(mm). '1mm 미만'·'30.0~50.0mm' 같은 범위 표기면 null */
  pcpMm?: number | null;
  /** 시간당 신적설('적설 없음', '1cm 미만', '2cm'). 단기예보에만 있음 */
  sno?: string | null;
  pty: number | string | null;
  pop: number | null;
  sky: number | string | null;
  source: string;
  base: string;
  pcpText?: string | null;
  ptyName?: string | null;
  skyName?: string | null;
  /** 요소별 발표·유효구간 (옷차림 강수 판단에 사용) */
  items?: Partial<
    Record<
      'ta' | 'hm' | 'ws' | 'pop' | 'pcp' | 'pty' | 'sky' | 'sno',
      { source?: string; base?: string; intervalStart?: string; intervalEnd?: string }
    >
  >;
}

export interface ApiRtForecastDayItem {
  date: string;
  dayOfWeek?: string;
  tmX?: number | null;
  tmN?: number | null;
  max?: number | null;
  min?: number | null;
  popMax?: number | null;
  pop?: number | null;
  pcpSum?: number | null;
  skyCode?: number | null;
  skyName?: string | null;
  sky?: string | null;
  wf?: string | null;
  ptyCode?: number | null;
  ptyName?: string | null;
  isObserved?: boolean;
  normalMax?: number | null;
  normalMin?: number | null;
  maxCmp?: ApiBasisStat[];
  minCmp?: ApiBasisStat[];
  source?: string;
  maxSource?: string | null;
  wxSource?: string | null;
}

export type ApiReleaseInfo = string | { base?: string; freshness?: { state?: string; ageMin?: number; text?: string } } | null;

export interface ApiRtForecastResponse {
  ok: boolean;
  now?: string;
  date?: string;
  station: ApiStationRef;
  releases?: {
    ultra?: ApiReleaseInfo;
    vilage?: ApiReleaseInfo;
    mid?: ApiReleaseInfo;
    midTa?: ApiReleaseInfo;
    midLand?: ApiReleaseInfo;
  };
  hours: ApiRtForecastHourItem[];
  days: ApiRtForecastDayItem[];
  week?: ApiRtForecastDayItem[] | { from?: string; to?: string; days?: ApiRtForecastDayItem[] };
}

export interface ApiRtForecastWindItem {
  time: string;
  vec: number | null;
  ws: number | null;
  source: string;
  base: string;
}

export interface ApiRtForecastWindResponse {
  ok?: boolean;
  now?: string;
  station?: ApiStationRef;
  hours: ApiRtForecastWindItem[];
  note?: string;
}

export interface ApiRtRegionRow {
  id: string;
  name: string;
  category?: string;
  lat: number;
  lon: number;
  ta: number | null;
  hm: number | null;
  ws: number | null;
  rn: number | null;
  pty: string | null;
  diff: number | null;
  percentile: number | null;
  rank: number | null;
  summary?: string | null;
}

export interface ApiRtRegionsResponse {
  ok: boolean;
  asOf?: string;
  time?: string;
  periods?: ApiPeriodMeta;
  rows: ApiRtRegionRow[];
  rankings?: {
    maxTa?: { id: string; name: string; value: number | null };
    minTa?: { id: string; name: string; value: number | null };
    maxRn?: { id: string; name: string; value: number | null };
    maxWs?: { id: string; name: string; value: number | null };
  };
  note?: string;
}

export interface ApiRtRecordDayItem {
  id: string;
  title: string;
  metric: string;
  value: number | null;
  unit: string;
  date: string;
  year?: number;
  rank?: number;
  note?: string;
}

export interface ApiRtRecordsResponse {
  ok: boolean;
  station: ApiStationRef;
  now?: string;
  periods?: ApiPeriodMeta;
  now_rank?: {
    ta: number | null;
    rank: number | null;
    total: number | null;
    topPercentile: number | null;
    label: string;
  } | null;
  rain1h?: {
    value: number | null;
    rank: number | null;
    historicalMax: number | null;
    date: string | null;
  } | null;
  rainCalendar30d?: {
    rainyDays: number;
    dryDays: number;
    missingDays: number;
    totalMm: number | null;
    lastRainDate: string | null;
    lastRainMm: number | null;
    dryStreakDays: number;
  } | null;
  days: ApiRtRecordDayItem[];
  rule?: string;
}

export interface ApiRtLifeItem {
  id: string;
  name: string;
  category: string;
  score: number | null;
  level: string;
  valueText: string;
  comment: string;
  icon?: string;
}

export interface ApiRtLifeScenario {
  id: string;
  title: string;
  hours?: string;
  status: string;
  description: string;
  suitabilities?: Array<{ label: string; value: string }>;
}

export interface ApiRtLifeResponse {
  ok: boolean;
  now?: string;
  date?: string;
  station: ApiStationRef;
  items: ApiRtLifeItem[];
  scenarios: ApiRtLifeScenario[];
}

export interface ApiRtSimilarMatch {
  date: string;
  score: number;
  similarityPercent: number;
  taDiff: number | null;
  hmDiff: number | null;
  weatherSummary: string;
  taMax?: number | null;
  taMin?: number | null;
  rnDay?: number | null;
}

export interface ApiRtSimilarResponse {
  ok: boolean;
  station: ApiStationRef;
  day?: string;
  source?: string;
  kind?: string;
  matches: ApiRtSimilarMatch[];
}

export interface ApiRtStoryItem {
  id: string;
  title: string;
  category: string;
  kind?: 'obs' | 'fcst' | 'mix' | string;
  content: string;
  howCalculated?: string;
  evidence?: string;
  tags: string[];
  createdAt?: string;
}

export interface ApiRtStoriesResponse {
  ok: boolean;
  station: ApiStationRef;
  basis?: string;
  totalCandidates?: number;
  stories: ApiRtStoryItem[];
  rainCalendar?: {
    days: Array<{ date: string; state: 'wet' | 'dry' | 'missing' | 'pending'; mm: number | null }>;
    note?: string;
  };
}

export interface ApiRtSeasonEvent {
  id: string;
  name: string;
  season: string;
  expectedDate: string | null;
  actualDate: string | null;
  diffDays: number | null;
  status: string;
  historicalAvgDate: string | null;
  occurredSeasons?: number;
  totalSeasons?: number;
  note?: string;
}

export interface ApiRtSeasonsResponse {
  ok: boolean;
  station: ApiStationRef;
  now?: string;
  basisId?: BasisId;
  events: ApiRtSeasonEvent[];
}

export interface ApiStatsYearlyRow {
  year: number;
  start?: string;
  end?: string;
  days?: number;
  obs?: number;
  value: number | null;
  date?: string | null;
  status?: string;
  missingDates?: string[] | string;
}

export interface ApiStatsYearlyResponse {
  ok: boolean;
  station?: ApiStationRef;
  source?: string;
  rows: ApiStatsYearlyRow[];
  period?: { key?: string; label?: string };
  metric?: { id?: string; label?: string; unit?: string };
  fromYear?: number;
  toYear?: number;
  asOf?: string;
  text?: string[];
  /** 기준 연대(자료가 온전한 해 8개 이상인 가장 이른 10년) 대비 최근 완료 10개 연도. 서울 기온은 1970년대 대비. */
  delta?: ApiStatsDelta;
  /** 10년 단위 평균. status 가 complete 가 아닌 연대는 비교에서 빼도 된다. */
  decadeMeans?: Array<{ decade: number; label: string; from: number; to: number; mean: number | null; n: number; status?: string }>;
  meta?: {
    station?: ApiStationRef;
    metric?: { id: string; label: string; unit: string; agg?: string };
    period?: { fromYear: number; toYear: number };
    source?: string;
    asOf?: string;
  };
}

export interface ApiStatsRegionResponse {
  ok: boolean;
  view?: string;
  source?: string;
  timezone?: string;
  dataVersion?: string;
  table: {
    columns: Array<{ key: string; label: string }>;
    rows: Array<Record<string, string | number | null>>;
  };
}

export interface ApiStatsDateWeatherHistoricalItem {
  year: number;
  solarDate: string;
  lunarDate?: string | null;
  taAvg: number | null;
  taMax: number | null;
  taMin: number | null;
  rnDay: number | null;
  wsAvg: number | null;
  summary: string | null;
}

export interface ApiStatsDateWeatherResponse {
  ok: boolean;
  date?: string;
  station: ApiStationRef;
  weather: {
    taAvg: number | null;
    taMax: number | null;
    taMin: number | null;
    rnAvg: number | null;
    rainProbability: number | null;
    typicalSummary: string;
  };
  historical: ApiStatsDateWeatherHistoricalItem[];
}

export interface ApiStatsBattleContestant {
  date: string;
  taAvg: number | null;
  taMax: number | null;
  taMin: number | null;
  rnDay: number | null;
  wsAvg: number | null;
  score: number;
}

export interface ApiStatsDateBattleResponse {
  ok: boolean;
  station: ApiStationRef;
  contestant1: ApiStatsBattleContestant;
  contestant2: ApiStatsBattleContestant;
  winner: {
    date: string;
    reason: string;
    scoreDiff: number;
  };
}

export interface ApiStatsHighlightCard {
  id: string;
  title: string;
  question?: string;
  metric: string;
  value: number | string | null;
  pastValue?: number | string | null;
  recentValue?: number | string | null;
  unit: string;
  description: string;
  badge: string | null;
  trend: 'up' | 'down' | 'flat' | string | null;
}

/** 기준 연대 비교(서버 delta 구조). baseline=가장 이른(또는 1990년대) 연대, recent=최근 완료 10개 연도. */
export interface ApiStatsDelta {
  baseline: { from: number; to: number; label: string; mean: number | null; n?: number };
  recent: { from: number; to: number; mean: number | null; n?: number };
  available: boolean;
  reason?: string | null;
  delta: number | null;
  unit?: string;
  pct?: number | null;
}

/** 질문 카드의 서버 필드. delta/text=1990년대 기준(예전), deltaLong/textLong=일자료 첫해부터 온전한 해 8개 이상인 가장 이른 연대 기준. */
export interface ApiStatsHighlightExtra {
  q?: string;
  periodLabel?: string;
  metricInfo?: { label?: string; unit?: string };
  delta?: ApiStatsDelta;
  deltaLong?: ApiStatsDelta;
  text?: string;
  textLong?: string;
}

export interface ApiStatsLifeHeatResponse {
  ok: boolean;
  fromYear?: number;
  toYear?: number;
  firstDelta?: ApiStatsDelta;
  firstDeltaLong?: ApiStatsDelta;
}

export interface ApiStatsLifeWeekendResponse {
  ok: boolean;
  fromYear: number;
  toYear: number;
  diff: number | null;
  weekend: { share: number | null };
  weekday: { share: number | null };
}

export interface ApiStatsHighlightsResponse {
  ok: boolean;
  station: { station_id: string; station_name: string } | ApiStationRef;
  asOf?: string;
  source?: string;
  cards: ApiStatsHighlightCard[];
}

/** 특정일 종류 — 대학수학능력시험 / 학력고사 / 명절·기념일 / 직접 추가. weather.nuni.co.kr /api/calendar/events 기준. */
export type ApiCalendarEventKind = 'csat' | 'hakryeok' | 'holiday' | 'custom';

/**
 * /api/calendar/events 의 한 건. 음력(설날·추석)은 서버가 이미 양력 날짜(solarDate)로 바꿔 준다.
 * 앱에서는 음력을 다시 계산하지 않고 solarDate 만 쓴다.
 */
export interface ApiCalendarEvent {
  id: string;
  kind: ApiCalendarEventKind | string;
  kindLabel: string;
  label: string;
  note: string | null;
  /** 그 해 한 번뿐인 날(수능·학력고사 등)이면 true. 설날·추석 같은 반복 규칙은 false. */
  oneOff: boolean;
  /** 기준 연도. 설날·추석은 그 양력 날짜의 해, 수능은 시험을 본 해. */
  year: number;
  /** '2026학년도' 같은 표기. 없으면 null. */
  yearLabel: string | null;
  /** 그 해의 양력 날짜 YYYY-MM-DD */
  solarDate: string;
  /** 예: '음력 2026년 1월 1일'. 없으면 null. */
  lunarText: string | null;
}

export interface ApiCalendarEventsResponse {
  ok: boolean;
  version?: string;
  events: ApiCalendarEvent[];
  errors?: string[];
}
/**
 * 특정일 종류 — /api/stats/date-series 의 kind. 대학수학능력시험 / 학력고사 / 명절·기념일 / 직접 추가.
 * weather.nuni.co.kr 운영 응답 기준.
 */
export type ApiDateSeriesKind = 'suneung' | 'csat' | 'hakryeok' | 'holiday' | 'custom';

/** 한 점의 관측값(그날 하루). 관측 전(future)이거나 그날 행이 없으면 null 이다 — 0 으로 채우지 않는다. */
export interface ApiDateSeriesValues {
  avg: number | null;
  max: number | null;
  min: number | null;
  range?: number | null;
  rain: number | null;
  wind?: number | null;
  hum?: number | null;
  gust?: number | null;
  sun?: number | null;
  nsnow?: number | null;
}

/**
 * /api/stats/date-series 의 한 점 = 그해 그 특정일의 실제 양력 날짜 하루.
 * 수능일처럼 해마다 날짜가 바뀌는 날을 '그날 하루'로 이어 보기 위한 자료다.
 */
export interface ApiDateSeriesPoint {
  eventId: string;
  kind?: ApiDateSeriesKind | string;
  /** 예: '2027학년도 대학수학능력시험' */
  label: string;
  /** 예: '2027학년도'. 설날·추석처럼 학년도가 없는 날은 null. */
  yearLabel: string | null;
  /** 수능일(학력고사) 한 계열에서 어느 시험인지: '수능' | '학력고사'. 그 밖의 종류는 null. */
  exam?: string | null;
  /** 예: '포항 지진으로 1주 연기'. 없으면 null. */
  note: string | null;
  oneOff?: boolean;
  /** 그 점의 양력 날짜의 해 */
  year: number;
  /** 그해 실제 양력 날짜 YYYY-MM-DD */
  solarDate: string;
  lunarDate?: string | null;
  /** 예: '음력 2026년 1월 1일'. 없으면 null. */
  lunarText: string | null;
  dateStatus: string;
  rowPresent: boolean;
  values: ApiDateSeriesValues;
  fieldStatus?: Record<string, string>;
  rainNorm?: string;
}

/** summarize() 결과 — 값이 없는 해는 빼고 센다. */
export interface ApiDateSeriesStat {
  n: number;
  eligible?: number;
  mean: number | null;
  min: number | null;
  max: number | null;
  minYears?: number[];
  maxYears?: number[];
  candidateYears?: number[];
}

export interface ApiDateSeriesExtreme {
  field?: string;
  value: number | null;
  label?: string;
  yearLabel: string | null;
  solarDate: string;
  year: number;
  years: number[];
  tie: boolean;
}

export interface ApiDateSeriesRecent10 {
  fromYear: number;
  toYear: number;
  label: string;
  full10?: boolean;
  points: number;
  max: ApiDateSeriesStat;
  min: ApiDateSeriesStat;
  avg?: ApiDateSeriesStat;
  rain?: ApiDateSeriesStat;
  rainCount: { k: number; n: number; share: number };
}

export interface ApiDateSeriesSummary {
  max: ApiDateSeriesStat;
  min: ApiDateSeriesStat;
  avg: ApiDateSeriesStat;
  rain?: ApiDateSeriesStat;
  rainCount: { k: number; n: number; share: number; hitYears: number[] };
  extremes: {
    hottest: ApiDateSeriesExtreme;
    coldest: ApiDateSeriesExtreme;
    wettest: ApiDateSeriesExtreme;
  };
  excluded: Array<{
    year: number;
    yearLabel: string | null;
    label: string;
    solarDate: string;
    dateStatus: string;
    reason: string;
    reasonText: string;
  }>;
  recent10: ApiDateSeriesRecent10;
}

export interface ApiDateSeriesSeries {
  /** 수능일(학력고사) 한 계열일 때 시험별 점 수. 그 밖의 종류에는 없다. */
  exams?: { suneung: number; hakryeok: number };
  kind: ApiDateSeriesKind | string;
  kindLabel: string;
  label: string | null;
  /** 예: '수능일' */
  name: string;
  /** 예: '수능일 날씨 — 1994~2026년' */
  title: string;
  yearLabelFrom: string | null;
  yearLabelTo: string | null;
  yearLabelRange: string | null;
  version?: string;
  counts: { points: number; withData: number; missing: number; rain: number };
}

/** 명절·기념일 전용 질문 한 개(예: '귀성길(연휴)에 눈이나 비가 왔을까?'). k/n = 해당한 해 / 판정할 수 있던 해. */
export interface ApiHolidayQuestion {
  id: string;
  question: string;
  yes: string;
  k: number;
  n: number;
  share: number | null;
  years: number[];
  unknownYears?: number[];
  trend?: { recentFrom: number; recent: { k: number; n: number }; before: { k: number; n: number } } | null;
  notable?: Array<{ year?: number; text: string }>;
}

/** 명절·기념일 이름별 전용 질문 묶음(서버 date-holiday-engine). 이름이 다른 날은 절대 섞지 않는다. */
export interface ApiHolidayAnalysis {
  label: string;
  profile?: string;
  specific?: boolean;
  title: string;
  subtitle?: string;
  window?: { from: number; to: number; recentFrom?: number };
  years?: { total: number; withData: number; noData: number };
  questions: ApiHolidayQuestion[];
  limits?: string[];
}

export interface ApiDateSeriesResponse {
  ok: boolean;
  source: string;
  timezone?: string;
  today?: string;
  station: {
    station_id: string;
    station_name: string;
    region?: string;
    dailyFirst?: string;
    dailyLast?: string;
  };
  points: ApiDateSeriesPoint[];
  missingYears: number[];
  series: ApiDateSeriesSeries;
  /** 명절·직접 추가에서 이름이 하나일 때의 전용 질문. 여럿이면 null(holidays 참고). */
  holiday?: ApiHolidayAnalysis | null;
  holidays?: ApiHolidayAnalysis[];
  window: {
    fromYear: number;
    toYear: number;
    label: string;
    points: number;
    dataFrom: number | null;
    dataTo: number | null;
  };
  summary: ApiDateSeriesSummary;
  policyVersion?: string;
  calendarVersion?: string;
  statusText?: Record<string, string>;
  dataRevision?: { daily?: number; dailyLast?: string };
  dailyFrom?: string;
  lunarRange?: { fromYear: number; toYear: number; solarFrom?: string; solarTo?: string };
}
