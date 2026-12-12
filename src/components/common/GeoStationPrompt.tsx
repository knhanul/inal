import React, { useEffect, useRef, useState } from 'react';
import { MapPin, X, Loader2 } from 'lucide-react';
import type { StationSource } from '../../store/settingsStore';
import {
  closeGeoAsk,
  geoAskClosed,
  geoErrorText,
  geoPermission,
  kmText,
  locateNearestStation,
  type GeoError,
} from '../../lib/geoStation';
import { holdInstallPrompt } from '../../lib/installPrompt';

// 주소(공유 링크 등)에 지점이 들어 있었고 저장된 지점과 다르면, 이번 방문에서는 위치로 바꾸지 않는다.
const URL_LOCK: boolean = (() => {
  if (typeof window === 'undefined') return false;
  try {
    const q = new URLSearchParams(window.location.search);
    const stn = q.get('stn') || q.get('station');
    if (!stn) return false;
    const saved = JSON.parse(window.localStorage.getItem('inal:user-settings:v1') || '{}');
    return String(saved.stationId || '') !== stn;
  } catch {
    return false;
  }
})();

// 앱을 켤 때 한 번만 확인한다(탭을 오가며 다시 그려져도 반복하지 않음).
let checkedThisLaunch = false;

type State =
  | { kind: 'hidden' }
  | { kind: 'offer' }
  | { kind: 'busy' }
  | { kind: 'done'; name: string; km: number }
  | { kind: 'error'; error: GeoError };

interface Props {
  stationId: string;
  stationSource: StationSource;
  onSelect: (stationId: string, source: StationSource) => void;
}

/**
 * 첫 화면 위 작은 안내.
 * - 위치 권한이 이미 '허용'이면 묻지 않고 가장 가까운 지점으로 맞춘다(직접 고른 지점이 없을 때).
 * - 아직 묻지 않았으면 '내 위치로 볼까요?'를 한 번 보여 준다. 닫거나 거부하면 다시 띄우지 않는다.
 */
export const GeoStationPrompt: React.FC<Props> = ({ stationId, stationSource, onSelect }) => {
  const [state, setState] = useState<State>({ kind: 'hidden' });
  const latest = useRef({ stationId, onSelect });
  latest.current = { stationId, onSelect };

  const run = async (interactive: boolean) => {
    if (interactive) setState({ kind: 'busy' });
    const r = await locateNearestStation(interactive);
    if (!r.ok) {
      if (r.error === 'denied') closeGeoAsk('denied');
      setState(interactive ? { kind: 'error', error: r.error } : { kind: 'hidden' });
      return;
    }
    const changed = r.station.id !== latest.current.stationId;
    latest.current.onSelect(r.station.id, 'geo');
    closeGeoAsk('dismissed');
    // 조용히 맞춘 경우에는 지점이 바뀌었을 때만 알려 준다.
    setState(interactive || changed ? { kind: 'done', name: r.station.name, km: r.km } : { kind: 'hidden' });
  };

  useEffect(() => {
    if (checkedThisLaunch) return;
    checkedThisLaunch = true;
    if (stationSource === 'manual' || URL_LOCK) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    let alive = true;
    void (async () => {
      const perm = await geoPermission();
      if (!alive) return;
      if (perm === 'granted') return void run(false);
      if (perm === 'denied') return void closeGeoAsk('denied');
      if (stationSource === 'default' && !geoAskClosed()) setState({ kind: 'offer' });
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 위치 안내가 떠 있는 동안에는 하단 설치 안내를 숨겨, 첫 화면에 안내가 두 개 겹치지 않게 한다.
  const visible = state.kind !== 'hidden';
  useEffect(() => {
    holdInstallPrompt(visible);
    return () => holdInstallPrompt(false);
  }, [visible]);

  // '…로 맞췄어요'는 잠깐 보여 주고 사라진다.
  useEffect(() => {
    if (state.kind !== 'done') return;
    const t = window.setTimeout(() => setState({ kind: 'hidden' }), 6000);
    return () => window.clearTimeout(t);
  }, [state]);

  if (state.kind === 'hidden') return null;

  const close = () => {
    if (state.kind === 'offer') closeGeoAsk('dismissed');
    setState({ kind: 'hidden' });
  };

  return (
    <div
      className="mb-2 flex items-start gap-2.5 rounded-2xl border border-inal-border bg-inal-surface px-3.5 py-3 shadow-sm"
      role={state.kind === 'error' ? 'alert' : 'status'}
    >
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-inal-accentSoft text-inal-accent">
        {state.kind === 'busy' ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        {state.kind === 'offer' && (
          <>
            <p className="text-[13px] font-semibold text-inal-text">내 위치에서 가장 가까운 관측소로 볼까요?</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-inal-textMuted">위치는 이 휴대폰에서 거리 계산에만 쓰고 저장하거나 보내지 않아요.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => void run(true)} className="rounded-full bg-inal-accent px-3.5 py-1.5 text-xs font-bold text-white active:scale-95">
                위치 사용
              </button>
              <button type="button" onClick={close} className="rounded-full bg-inal-surfaceSubtle px-3.5 py-1.5 text-xs font-semibold text-inal-textMuted active:scale-95">
                괜찮아요
              </button>
            </div>
          </>
        )}
        {state.kind === 'busy' && <p className="py-1 text-[13px] text-inal-text">위치를 확인하는 중이에요…</p>}
        {state.kind === 'done' && (
          <p className="py-1 text-[13px] text-inal-text">
            내 위치에서 가장 가까운 <b>{state.name}</b> 관측소(약 {kmText(state.km)})로 맞췄어요.
          </p>
        )}
        {state.kind === 'error' && (
          <>
            <p className="text-[12px] leading-relaxed text-inal-text">{geoErrorText(state.error)}</p>
            {state.error !== 'unsupported' && state.error !== 'insecure' && (
              <button type="button" onClick={() => void run(true)} className="mt-2 rounded-full bg-inal-surfaceSubtle px-3.5 py-1.5 text-xs font-semibold text-inal-text active:scale-95">
                다시 시도
              </button>
            )}
          </>
        )}
      </div>
      {state.kind !== 'busy' && (
        <button type="button" onClick={close} aria-label="위치 안내 닫기" className="-mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-inal-textSoft">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
