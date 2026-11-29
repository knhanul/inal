import type { BasisId } from '../types/api';
import type { StationInfo } from '../types/domain';

export const ASOS_STATIONS: StationInfo[] = [
  { id: '108', name: '서울', regionGroup: '수도권', lat: 37.5714, lon: 126.9658, gridNx: 60, gridNy: 127, isDefaultFavorite: true },
  { id: '112', name: '인천', regionGroup: '수도권', lat: 37.4777, lon: 126.6249, gridNx: 55, gridNy: 124, isDefaultFavorite: true },
  { id: '119', name: '수원', regionGroup: '수도권', lat: 37.2723, lon: 126.9853, gridNx: 60, gridNy: 121 },
  { id: '133', name: '대전', regionGroup: '충청', lat: 36.372, lon: 127.3721, gridNx: 67, gridNy: 100 },
  { id: '143', name: '대구', regionGroup: '경상', lat: 35.8779, lon: 128.6529, gridNx: 89, gridNy: 90 },
  { id: '156', name: '광주', regionGroup: '전라', lat: 35.1729, lon: 126.8915, gridNx: 58, gridNy: 74 },
  { id: '159', name: '부산', regionGroup: '경상', lat: 35.1047, lon: 129.032, gridNx: 98, gridNy: 76, isDefaultFavorite: true },
  { id: '184', name: '제주', regionGroup: '제주', lat: 33.5141, lon: 126.5297, gridNx: 52, gridNy: 38 },
];

export const BASIS_OPTIONS: Array<{ id: BasisId; label: string; subLabel: string }> = [
  { id: 'all', label: '전체 기간', subLabel: '일자료 1970~ · 시간자료 1990~' },
  { id: 'r10', label: '최근 10년', subLabel: '2016~2025 (10년)' },
  { id: 'r5', label: '최근 5년', subLabel: '2021~2025 (5년)' },
];

export function getStationById(stationId: string): StationInfo {
  return ASOS_STATIONS.find((s) => s.id === stationId) || ASOS_STATIONS[0];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

/**
 * 공식 일자료(ASOS 일자료)가 시작하는 해. 일자료로 세는 비교(연도별·지역별·질문 카드·주말 비)는 여기서부터 부른다.
 * 시간 관측(정시 기온·습도·바람, 열대야·출퇴근 같은 시각 단위 지표)은 서버(rt/*)가 1990년부터라 이 값을 쓰지 않는다.
 */
export const DAILY_FROM_YEAR = 1970;

export const WEATHER_ENDPOINTS = {
  now: (station: string) => `${API_BASE}/rt/now?station=${encodeURIComponent(station)}`,
  today: (station: string) => `${API_BASE}/rt/today?station=${encodeURIComponent(station)}`,
  forecast: (station: string) => `${API_BASE}/rt/forecast?station=${encodeURIComponent(station)}`,
  forecastWind: (station: string) => `${API_BASE}/rt/forecast-wind?station=${encodeURIComponent(station)}`,
  regions: () => `${API_BASE}/rt/regions`,
  baseline: (station: string, field = 'ta') => `${API_BASE}/rt/baseline?station=${encodeURIComponent(station)}&field=${encodeURIComponent(field)}`,
  records: (station: string) => `${API_BASE}/rt/records?station=${encodeURIComponent(station)}`,
  life: (station: string) => `${API_BASE}/rt/life?station=${encodeURIComponent(station)}`,
  similar: (station: string) => `${API_BASE}/rt/similar?station=${encodeURIComponent(station)}`,
  stories: (station: string) => `${API_BASE}/rt/stories?station=${encodeURIComponent(station)}`,
  seasons: (station: string, basis: BasisId = 'all') => `${API_BASE}/rt/seasons?station=${encodeURIComponent(station)}&basis=${encodeURIComponent(basis)}`,
  yearly: (station: string, metric = 'avg_temp') => `${API_BASE}/stats/yearly?station=${encodeURIComponent(station)}&metric=${encodeURIComponent(metric)}&from=${DAILY_FROM_YEAR}`,
  regionStats: (stations = '108,159,184') => `${API_BASE}/stats/region?stations=${encodeURIComponent(stations)}&from=${DAILY_FROM_YEAR}`,
  /** 더위가 더 일찍? — 응답의 firstDeltaLong 이 일자료 첫해부터 온전한 해 8개 이상인 가장 이른 연대(서울은 1970년대) 기준이다. */
  lifeHeat: (station: string) => `${API_BASE}/stats/life/heat?station=${encodeURIComponent(station)}`,
  /** 주말에 비가 더 올까? — from 을 주면 그 해부터, 안 주면 서버 기본(1990~). */
  lifeWeekend: (station: string, from?: number) =>
    `${API_BASE}/stats/life/weekend?station=${encodeURIComponent(station)}${from ? `&from=${from}` : ''}`,
  /** 같은 월·일: period=recent10(최근 10년) 또는 all(전체 — 일자료 첫해 1970부터). */
  dateWeather: (station: string, month: number, day: number, period: 'recent10' | 'all' = 'recent10') => `${API_BASE}/stats/date-weather?stn=${encodeURIComponent(station)}&cal=solar&m=${month}&d=${day}&period=${period}&part=daily`,
  dateBattle: (station: string, battleCases: Array<{ month: number; day: number }>) => {
    const ids = ['A', 'B', 'C', 'D'] as const;
    const cases = battleCases
      .slice(0, 4)
      .map((c, i) => `${ids[i]}.${station}.S.${Number(c.month)}.${Number(c.day)}.0`)
      .join(',');
    return `${API_BASE}/stats/date-battle?stn=${encodeURIComponent(station)}&cases=${encodeURIComponent(cases)}&period=recent10&part=summary`;
  },
  highlights: (station: string) => `${API_BASE}/stats/highlights?station=${encodeURIComponent(station)}`,
  /**
   * 특정일 '해마다 실제 날짜' — 수능일·학력고사일·설날·추석이 해마다 며칠이었는지 그날 하루의 날씨.
   * label 은 명절·직접 추가처럼 같은 kind 안에 이름이 여럿일 때만 쓴다(수능·학력고사는 비운다).
   */
  dateSeries: (station: string, kind: string, label: string, from: number, to: number) => {
    const q = new URLSearchParams({ stn: String(station), kind: String(kind) });
    if (label) q.set('label', label);
    q.set('from', String(from));
    q.set('to', String(to));
    return `${API_BASE}/stats/date-series?${q.toString()}`;
  },
  /** 같은 조회의 CSV 내려받기 주소(형식만 csv 로 바꾼다). */
  dateSeriesCsv: (station: string, kind: string, label: string, from: number, to: number) =>
    `${WEATHER_ENDPOINTS.dateSeries(station, kind, label, from, to)}&format=csv`,
  /** 특정일(설날·추석·수능 등). 지점과 무관한 달력 자료라 station 파라미터가 없다. */
  calendarEvents: (from: number, to: number) => `${API_BASE}/calendar/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
} as const;
