import React, { useState } from 'react';
import { X, Search, MapPin, Navigation, Check } from 'lucide-react';
import { REGION_ORDER, getStationById } from '../../api/endpoints';
import { useStations } from '../../hooks/useStations';
import { useRtRegionsQuery } from '../../hooks/useWeatherQueries';
import { formatTemp } from '../../api/mappers';
import type { StationSource } from '../../store/settingsStore';
import { geoErrorText, kmText, locateNearestStation, distanceKm } from '../../lib/geoStation';

interface RegionSelectorProps {
  isOpen: boolean;
  currentStationId: string;
  recentStationIds: string[];
  onSelectStation: (stationId: string, source?: StationSource) => void;
  onClose: () => void;
}

export const RegionSelector: React.FC<RegionSelectorProps> = ({
  isOpen,
  currentStationId,
  recentStationIds,
  onSelectStation,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  // 이번에 위치를 확인했으면 지점마다 거리(km)를 보여 주고 가까운 순으로 늘어놓는다(좌표 자체는 버림)
  const [distances, setDistances] = useState<Map<string, number> | null>(null);
  const regionsQuery = useRtRegionsQuery(isOpen);
  const stations = useStations();

  if (!isOpen) return null;

  const liveMap = new Map((regionsQuery.data?.data.rows || []).map((row) => [String(row.id), row]));
  const filteredStations = stations.filter((st) => {
    const q = searchQuery.trim();
    if (!q) return true;
    return st.name.includes(q) || st.regionGroup.includes(q) || st.id.includes(q);
  }).sort((a, b) => (distances ? (distances.get(a.id) ?? 0) - (distances.get(b.id) ?? 0) : 0));

  // 권역별로 묶는다(검색 중에도 묶음 유지). 위치를 확인했으면 '가까운 순' 한 묶음.
  const groups: Array<{ name: string; items: typeof filteredStations }> = distances
    ? [{ name: '가까운 순', items: filteredStations }]
    : (() => {
        const m = new Map<string, typeof filteredStations>();
        for (const st of filteredStations) m.set(st.regionGroup, [...(m.get(st.regionGroup) || []), st]);
        const rank = (n: string) => (REGION_ORDER.indexOf(n) === -1 ? 99 : REGION_ORDER.indexOf(n));
        return [...m.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([name, items]) => ({ name, items }));
      })();

  const handleFindNearestGps = async () => {
    if (gpsBusy) return;
    setGpsBusy(true);
    setGpsStatus('현재 위치와 가장 가까운 기상청 관측지점을 찾는 중이에요…');
    const r = await locateNearestStation(true);
    setGpsBusy(false);
    if (!r.ok) {
      setGpsStatus(geoErrorText(r.error));
      return;
    }
    const near = r.station;
    setDistances(new Map(stations.map((st) => [st.id, distanceKm(r.lat, r.lon, st.lat, st.lon)])));
    setGpsStatus(`가장 가까운 '${near.name}' 관측소(약 ${kmText(r.km)})로 바꿨어요.`);
    onSelectStation(near.id, 'geo');
    window.setTimeout(onClose, 1200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="region-selector-title"
    >
      <div
        className="flex max-h-[85dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-inal-surface shadow-sheet"
        style={{ paddingBottom: 'calc(var(--safe-bottom) + 1rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-inal-border px-5 pt-3 pb-2">
          <div>
            <h2 id="region-selector-title" className="text-base font-bold text-inal-text">
              관측지점(지역) 선택
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="지역 선택 닫기" className="touch-target -mr-2 inline-flex items-center justify-center rounded-full text-inal-textMuted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-3 space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inal-textSoft" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="지역·권역 검색 (예: 동두천, 강원)"
                className="h-11 w-full rounded-xl border border-inal-border bg-inal-surfaceSubtle/60 pl-9 pr-3 text-xs text-inal-text placeholder:text-inal-textSoft focus:border-inal-accent focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleFindNearestGps}
              disabled={gpsBusy}
              className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl border border-inal-border bg-inal-surface px-3 text-xs font-semibold text-inal-text transition active:scale-95 disabled:opacity-60"
            >
              <Navigation className={`h-3.5 w-3.5 text-inal-accent ${gpsBusy ? 'animate-pulse' : ''}`} />
              <span>내 위치로</span>
            </button>
          </div>

          {gpsStatus && (
            <p className="rounded-xl bg-inal-accentSoft px-3 py-2 text-[11px] leading-relaxed text-inal-text">
              {gpsStatus}
            </p>
          )}

          {recentStationIds.length > 0 && !searchQuery && (
            <div>
              <span className="text-[11px] font-semibold text-inal-textMuted">최근 선택 지역</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {recentStationIds.map((id) => {
                  const st = getStationById(id);
                  const active = id === currentStationId;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onSelectStation(id);
                        onClose();
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        active ? 'bg-inal-accent text-white' : 'bg-inal-surfaceSubtle text-inal-text hover:bg-inal-border'
                      }`}
                    >
                      {st.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {groups.map((g) => (
          <div key={g.name} className="space-y-1.5">
            <span className="text-[11px] font-semibold text-inal-textMuted">
              {g.name} ({g.items.length}곳)
            </span>
            <div className="grid grid-cols-2 gap-2">
              {g.items.map((st) => {
                const isSelected = st.id === currentStationId;
                const live = liveMap.get(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      onSelectStation(st.id);
                      onClose();
                    }}
                    className={`flex items-center justify-between rounded-2xl border p-3 text-left transition ${
                      isSelected ? 'border-inal-accent bg-inal-accentSoft/60' : 'border-inal-border bg-inal-surface hover:bg-inal-surfaceSubtle/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1">
                        <MapPin className={`h-3.5 w-3.5 ${isSelected ? 'text-inal-accent' : 'text-inal-textSoft'}`} />
                        <span className="text-sm font-bold text-inal-text">{st.name}</span>
                        <span className="text-[10px] text-inal-textSoft">({st.id})</span>
                      </div>
                      <span className="mt-0.5 block text-[11px] text-inal-textMuted">
                        {st.regionGroup}
                        {distances?.has(st.id) ? ` · ${kmText(distances.get(st.id) as number)}` : ''}
                      </span>
                    </div>
                    <div className="text-right">
                      {(() => {
                        const liveTemp = live ? (live.ta ?? (live as unknown as { temp?: number | null }).temp ?? null) : null;
                        if (liveTemp !== null && liveTemp !== undefined) {
                          return (
                            <span className="block text-sm font-bold tabular-nums text-inal-text">
                              {formatTemp(liveTemp)}
                            </span>
                          );
                        }
                        return isSelected ? <Check className="h-4 w-4 text-inal-accent" /> : null;
                      })()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          ))}
          {groups.length === 0 && <p className="py-6 text-center text-xs text-inal-textMuted">찾는 지역이 없어요.</p>}
        </div>
      </div>
    </div>
  );
};
