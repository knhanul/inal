import type { BasisId } from '../types/api';
import type { StationInfo } from '../types/domain';

/** 서버 목록을 못 받았을 때 쓰는 기본 8곳(예전 고정 목록). */
export const FALLBACK_STATIONS: StationInfo[] = [
  { id: '108', name: '서울', regionGroup: '수도권', lat: 37.5714, lon: 126.9658, gridNx: 60, gridNy: 127, isDefaultFavorite: true, hubId: '108', areaName: '서울권', isHub: true },
  { id: '112', name: '인천', regionGroup: '수도권', lat: 37.4777, lon: 126.6249, gridNx: 55, gridNy: 124, isDefaultFavorite: true, hubId: '112', areaName: '인천권', isHub: true },
  { id: '119', name: '수원', regionGroup: '수도권', lat: 37.2723, lon: 126.9853, gridNx: 60, gridNy: 121, hubId: '119', areaName: '수원권', isHub: true },
  { id: '133', name: '대전', regionGroup: '충청', lat: 36.372, lon: 127.3721, gridNx: 67, gridNy: 100, hubId: '133', areaName: '대전권', isHub: true },
  { id: '143', name: '대구', regionGroup: '경상', lat: 35.8779, lon: 128.6529, gridNx: 89, gridNy: 90, hubId: '143', areaName: '대구권', isHub: true },
  { id: '156', name: '광주', regionGroup: '전라', lat: 35.1729, lon: 126.8915, gridNx: 58, gridNy: 74, hubId: '156', areaName: '광주권', isHub: true },
  { id: '159', name: '부산', regionGroup: '경상', lat: 35.1047, lon: 129.032, gridNx: 98, gridNy: 76, isDefaultFavorite: true, hubId: '159', areaName: '부산권', isHub: true },
  { id: '184', name: '제주', regionGroup: '제주', lat: 33.5141, lon: 126.5297, gridNx: 52, gridNy: 38, hubId: '184', areaName: '제주권', isHub: true },
];

/** 권역 표시 순서(지역 선택 화면 묶음). 목록에 없는 권역은 뒤에 붙는다. */
export const REGION_ORDER = ['수도권', '경기북부', '강원', '충청', '전라', '경상', '제주'];

/**
 * 권역(2026-12-12): 처음 8곳이 권역 대표, 나머지 지점은 서버(/api/stations 의 hub_station_id·area_name)가 정한 권역에 속한다.
 * 지금 날씨·예보는 고른 지점 자료, 이야기·지난 기록으로 만드는 비교는 권역 대표 지점 자료로 본다.
 */
export const HUB_IDS = FALLBACK_STATIONS.map((s) => s.id);
const rad = (d: number) => (d * Math.PI) / 180;
function km(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** 서버가 권역을 안 주면(예전 서버) 좌표로 가장 가까운 대표 지점 */
export function nearestHubId(lat: number, lon: number): string {
  let best = FALLBACK_STATIONS[0];
  for (const h of FALLBACK_STATIONS) if (km(lat, lon, h.lat, h.lon) < km(lat, lon, best.lat, best.lon)) best = h;
  return best.id;
}

/**
 * 현재 쓰는 관측지점 목록(서버 /api/stations 의 활성 지점). 배열은 그대로 두고 내용만 바꾼다 —
 * 그래서 ASOS_STATIONS 를 직접 읽는 곳(GPS 최근접·설정 검증)도 새 목록을 본다.
 */
export const ASOS_STATIONS: StationInfo[] = [...FALLBACK_STATIONS];
const STATIONS_CACHE_KEY = 'inal.stations.v1';
let stationsVer = 0;
const stationListeners = new Set<() => void>();
export const stationsVersion = () => stationsVer;
export function subscribeStations(fn: () => void) {
  stationListeners.add(fn);
  return () => {
    stationListeners.delete(fn);
  };
}
/** 서버(또는 지난번 저장한 서버 목록)에서 지점 목록을 받았는지. 기본 8곳만 있을 때는 false */
let stationsLoaded = false;
export const stationsAreLoaded = () => stationsLoaded;
/** 서버에서 꺼 둔 지점 → 그 권역 대표 지점(공유 링크로 꺼 둔 지점이 열렸을 때 대신 보여 줄 곳) */
const OFF_STATIONS = new Map<string, { name: string; hubId: string }>();
function rememberOffStations(rows: ServerStation[]) {
  OFF_STATIONS.clear();
  for (const r of rows) {
    if (!r || r.enabled === undefined || Boolean(Number(r.enabled))) continue;
    const id = String(r.station_id);
    const lat = Number(r.latitude), lon = Number(r.longitude);
    const hubId =
      r.hub_station_id != null && r.hub_station_id !== ''
        ? String(r.hub_station_id)
        : Number.isFinite(lat) && Number.isFinite(lon)
          ? nearestHubId(lat, lon)
          : FALLBACK_STATIONS[0].id;
    OFF_STATIONS.set(id, { name: r.station_name || id, hubId });
  }
}
/**
 * 지금 볼 수 있는 지점이면 그대로, 서버에서 꺼 둔 지점이면 그 권역 대표 지점, 모르는 번호면 null.
 * 목록을 아직 못 받았으면(기본 8곳뿐) 판단하지 않고 그대로 돌려준다.
 */
export function resolveViewableStation(stationId: string): { id: string; offName?: string } | null {
  if (ASOS_STATIONS.some((s) => s.id === stationId)) return { id: stationId };
  if (!stationsLoaded) return { id: stationId };
  const off = OFF_STATIONS.get(stationId);
  if (off && ASOS_STATIONS.some((s) => s.id === off.hubId)) return { id: off.hubId, offName: off.name };
  return null;
}
function setStations(list: StationInfo[]) {
  if (!list.length) return;
  stationsLoaded = true;
  ASOS_STATIONS.splice(0, ASOS_STATIONS.length, ...list);
  stationsVer++;
  stationListeners.forEach((fn) => fn());
}
type ServerStation = {
  station_id: string | number;
  station_name?: string;
  region?: string | null;
  enabled?: boolean | number;
  latitude?: number | null;
  longitude?: number | null;
  hub_station_id?: string | number | null;
  hub_name?: string | null;
  area_name?: string | null;
};
export function toStationInfo(rows: ServerStation[]): StationInfo[] {
  const fb = new Map(FALLBACK_STATIONS.map((s) => [s.id, s]));
  return rows
    .filter((r) => r && (r.enabled === undefined || Boolean(Number(r.enabled))) && r.latitude != null && r.longitude != null && Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude)))
    .map((r) => {
      const id = String(r.station_id);
      const f = fb.get(id);
      const lat = Number(r.latitude), lon = Number(r.longitude);
      const hubId = HUB_IDS.includes(id) ? id : r.hub_station_id != null && r.hub_station_id !== '' ? String(r.hub_station_id) : nearestHubId(lat, lon);
      const hubName = r.hub_name || fb.get(hubId)?.name || hubId;
      return {
        id,
        name: r.station_name || f?.name || id,
        regionGroup: r.region || f?.regionGroup || '기타',
        lat,
        lon,
        gridNx: f?.gridNx ?? 0,
        gridNy: f?.gridNy ?? 0,
        isDefaultFavorite: f?.isDefaultFavorite,
        hubId,
        areaName: r.area_name || `${hubName}권`,
        isHub: HUB_IDS.includes(id),
      };
    });
}
try {
  const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(STATIONS_CACHE_KEY) : null;
  if (cached) {
    const rows = JSON.parse(cached) as ServerStation[];
    rememberOffStations(rows);
    setStations(toStationInfo(rows));
  }
} catch {
  /* 저장된 목록이 깨졌으면 기본 8곳 */
}
/** 앱 시작 때 한 번: 서버 활성 지점으로 목록을 바꾼다. 실패하면 지금 목록(기본 8곳 또는 지난번 목록)을 그대로 쓴다. */
export async function refreshStations(): Promise<void> {
  try {
    const res = await fetch((import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '') + '/stations');
    if (!res.ok) return;
    const body = (await res.json()) as { data?: ServerStation[] } | ServerStation[];
    const rows = Array.isArray(body) ? body : body.data || [];
    const list = toStationInfo(rows);
    if (!list.length) return;
    rememberOffStations(rows);
    setStations(list);
    try {
      localStorage.setItem(STATIONS_CACHE_KEY, JSON.stringify(rows));
    } catch {
      /* 저장 못 해도 괜찮음 */
    }
  } catch {
    /* 네트워크 실패: 기본 목록 유지 */
  }
}

export const BASIS_OPTIONS: Array<{ id: BasisId; label: string; subLabel: string }> = [
  { id: 'all', label: '전체 기간', subLabel: '일자료 1970~ · 시간자료 1990~' },
  { id: 'r10', label: '최근 10년', subLabel: '2016~2025 (10년)' },
  { id: 'r5', label: '최근 5년', subLabel: '2021~2025 (5년)' },
];

export function getStationById(stationId: string): StationInfo {
  return ASOS_STATIONS.find((s) => s.id === stationId) || ASOS_STATIONS[0];
}

/** 이야기·지난 기록을 볼 권역 대표 지점 번호(대표 지점이거나 모르면 자기 자신) */
export function hubIdOf(stationId: string): string {
  const st = ASOS_STATIONS.find((s) => s.id === stationId);
  return st?.hubId || stationId;
}
/** 권역 이름(예: 서울권) */
export function areaNameOf(stationId: string): string {
  const st = ASOS_STATIONS.find((s) => s.id === stationId);
  if (st?.areaName) return st.areaName;
  const hub = ASOS_STATIONS.find((s) => s.id === hubIdOf(stationId));
  return hub ? `${hub.name}권` : '';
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
