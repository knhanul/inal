// 내 위치에서 가장 가까운 기상청 관측지점 찾기.
// 좌표는 이 기기 메모리에서 거리 계산에만 쓰고 저장·전송하지 않는다(지점 번호만 설정에 저장).
import { ASOS_STATIONS } from '../api/endpoints';
import type { StationInfo } from '../types/domain';

export type GeoError = 'unsupported' | 'insecure' | 'denied' | 'timeout' | 'unavailable';
export type GeoResult = { ok: true; station: StationInfo; km: number; lat: number; lon: number } | { ok: false; error: GeoError };

const rad = (d: number) => (d * Math.PI) / 180;

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function nearestStation(lat: number, lon: number, stations: StationInfo[] = ASOS_STATIONS): { station: StationInfo; km: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  let best: { station: StationInfo; km: number } | null = null;
  for (const st of stations) {
    const km = distanceKm(lat, lon, st.lat, st.lon);
    if (!best || km < best.km) best = { station: st, km };
  }
  return best;
}

export const kmText = (km: number) => (km < 10 ? `${Math.max(0.1, Math.round(km * 10) / 10)}km` : `${Math.round(km)}km`);

/** 브라우저 위치 권한 상태. 지원하지 않는 브라우저(아이폰 일부 등)는 'prompt'로 본다. */
export async function geoPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  try {
    const st = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
    return st.state === 'granted' || st.state === 'denied' ? st.state : 'prompt';
  } catch {
    return 'prompt';
  }
}

/**
 * 위치를 한 번 읽고 가장 가까운 지점을 돌려준다.
 * interactive(사용자가 버튼을 누름)면 기다리는 시간을 넉넉히 준다. 30분 안의 위치는 다시 쓴다.
 */
export function locateNearestStation(interactive: boolean): Promise<GeoResult> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return resolve({ ok: false, error: 'unsupported' });
    if (typeof window !== 'undefined' && window.isSecureContext === false) return resolve({ ok: false, error: 'insecure' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const near = nearestStation(pos.coords.latitude, pos.coords.longitude);
        resolve(near ? { ok: true, ...near, lat: pos.coords.latitude, lon: pos.coords.longitude } : { ok: false, error: 'unavailable' });
      },
      (e) => resolve({ ok: false, error: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: false, timeout: interactive ? 15000 : 8000, maximumAge: 30 * 60000 }
    );
  });
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** 실패했을 때 사용자에게 보일 문장 */
export function geoErrorText(error: GeoError): string {
  switch (error) {
    case 'denied':
      return isIos()
        ? '위치 사용이 꺼져 있어요. 아이폰 설정 → 개인정보 보호 및 보안 → 위치 서비스에서 Safari 웹사이트(홈 화면 앱이면 Safari)를 "앱을 사용하는 동안"으로 바꾼 뒤 다시 눌러 주세요.'
        : '위치 사용이 꺼져 있어요. 주소창 옆 자물쇠(또는 앱 정보 → 권한)에서 위치를 허용한 뒤 다시 눌러 주세요.';
    case 'timeout':
      return '위치를 확인하는 데 시간이 너무 걸렸어요. 휴대폰 위치(GPS)가 켜져 있는지 확인하고 다시 눌러 주세요.';
    case 'insecure':
      return '보안 연결(https)이 아니라서 위치를 쓸 수 없어요. 목록에서 직접 골라 주세요.';
    case 'unsupported':
      return '이 브라우저는 위치 기능을 지원하지 않아요. 목록에서 직접 골라 주세요.';
    default:
      return '위치를 확인하지 못했어요. 잠시 뒤 다시 누르거나 목록에서 직접 골라 주세요.';
  }
}

// 첫 화면 위치 안내를 '괜찮아요'로 닫았거나 권한이 거부되면 다시 띄우지 않는다.
const ASK_KEY = 'inal.geoAsk.v1';
export function geoAskClosed(): boolean {
  try {
    return !!window.localStorage.getItem(ASK_KEY);
  } catch {
    return false;
  }
}
export function closeGeoAsk(why: 'dismissed' | 'denied') {
  try {
    window.localStorage.setItem(ASK_KEY, why);
  } catch {
    // 사생활 모드
  }
}
