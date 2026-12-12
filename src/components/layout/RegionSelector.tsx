import React, { useState } from 'react';
import { X, Search, MapPin, Navigation, Check, Star, ChevronDown } from 'lucide-react';
import { HUB_IDS, getStationById, hubIdOf } from '../../api/endpoints';
import { useStations } from '../../hooks/useStations';
import { useRtRegionsQuery } from '../../hooks/useWeatherQueries';
import { formatTemp } from '../../api/mappers';
import type { StationSource } from '../../store/settingsStore';
import { geoErrorText, kmText, locateNearestStation, distanceKm } from '../../lib/geoStation';

interface RegionSelectorProps {
  isOpen: boolean;
  currentStationId: string;
  recentStationIds: string[];
  favoriteStationIds?: string[];
  onToggleFavorite?: (stationId: string) => void;
  onSelectStation: (stationId: string, source?: StationSource) => void;
  onClose: () => void;
}

export const RegionSelector: React.FC<RegionSelectorProps> = ({
  isOpen,
  currentStationId,
  recentStationIds,
  favoriteStationIds = [],
  onToggleFavorite,
  onSelectStation,
  onClose,
}) => {
  // 펼친 권역(대표 지점 번호). 처음엔 지금 지점이 속한 권역만 펼친다.
  const [openAreas, setOpenAreas] = useState<Set<string> | null>(null);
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
    return st.name.includes(q) || st.regionGroup.includes(q) || (st.areaName || '').includes(q) || st.id.includes(q);
  }).sort((a, b) => (distances ? (distances.get(a.id) ?? 0) - (distances.get(b.id) ?? 0) : 0));

  // 처음 8곳(권역 대표) 순서로 권역별로 묶는다. 대표 지점이 맨 앞, 나머지는 가나다순.
  // 위치를 확인했으면 '가까운 순' 한 묶음.
  const searching = searchQuery.trim() !== '';
  const grouped: Array<{ key: string; name: string; items: typeof filteredStations }> = distances
    ? [{ key: 'near', name: '가까운 순', items: filteredStations }]
    : (() => {
        const m = new Map<string, typeof filteredStations>();
        for (const st of filteredStations) {
          const hub = st.hubId || hubIdOf(st.id);
          m.set(hub, [...(m.get(hub) || []), st]);
        }
        const rank = (h: string) => (HUB_IDS.indexOf(h) === -1 ? 99 : HUB_IDS.indexOf(h));
        return [...m.entries()]
          .sort((a, b) => rank(a[0]) - rank(b[0]))
          .map(([hub, items]) => ({
            key: hub,
            name: getStationById(hub).areaName || `${getStationById(hub).name}권`,
            items: [...items].sort((a, b) => (a.id === hub ? -1 : b.id === hub ? 1 : a.name.localeCompare(b.name, 'ko'))),
          }));
      })();
  // 권역마다 한 곳뿐이면(서버에서 대표 지점만 켜 둔 상태) 접는 묶음 대신 한 목록으로 보여 준다.
  const singleEach = !distances && grouped.length > 0 && grouped.every((g) => g.items.length <= 1);
  const groups = singleEach
    ? [{ key: 'all', name: searching ? '찾은 지역' : '지역', items: grouped.flatMap((g) => g.items) }]
    : grouped;
  // 검색 예시는 지금 목록에 실제로 있는 이름으로(없는 '동두천·강원'을 예로 들지 않게)
  const sampleSub = stations.find((st) => !st.isHub);
  const searchPlaceholder = sampleSub
    ? `지역·권역 검색 (예: ${sampleSub.name}, ${sampleSub.areaName || '서울권'})`
    : `지역 검색 (예: ${stations.slice(-2).map((st) => st.name).join(', ') || '부산, 제주'})`;
  const currentHub = hubIdOf(currentStationId);
  const isOpenArea = (key: string) => key === 'all' || distances !== null || searching || (openAreas ? openAreas.has(key) : key === currentHub);
  const toggleArea = (key: string) => {
    const base = openAreas ?? new Set([currentHub]);
    const next = new Set(base);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setOpenAreas(next);
  };
  const favSet = new Set<string>(favoriteStationIds);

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
                placeholder={searchPlaceholder}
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

          {favoriteStationIds.length > 0 && !searchQuery && (
            <div>
              <span className="text-[11px] font-semibold text-inal-textMuted">즐겨찾기</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {favoriteStationIds.map((id) => {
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
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        active ? 'bg-inal-accent text-white' : 'bg-inal-surfaceSubtle text-inal-text hover:bg-inal-border'
                      }`}
                    >
                      <Star className="h-3 w-3" fill="currentColor" />
                      {st.name}
                    </button>
                  );
                })}
              </div>
            </div>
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
          <div key={g.key} className="space-y-1.5">
            <button
              type="button"
              onClick={() => toggleArea(g.key)}
              aria-expanded={isOpenArea(g.key)}
              className="flex w-full items-center justify-between rounded-xl bg-inal-surfaceSubtle/60 px-3 py-2 text-left"
            >
              <span className="text-xs font-bold text-inal-text">
                {g.name} <span className="font-semibold text-inal-textMuted">({g.items.length}곳)</span>
              </span>
              {!distances && !searching && g.key !== 'all' && (
                <ChevronDown className={`h-4 w-4 text-inal-textMuted transition ${isOpenArea(g.key) ? 'rotate-180' : ''}`} />
              )}
            </button>
            {isOpenArea(g.key) && (
            <div className="grid grid-cols-2 gap-2">
              {g.items.map((st) => {
                const isSelected = st.id === currentStationId;
                const live = liveMap.get(st.id);
                const isFav = favSet.has(st.id);
                return (
                  <div key={st.id} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectStation(st.id);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl border p-3 pr-8 text-left transition ${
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
                        {st.isHub ? `${st.areaName || st.regionGroup} 대표` : st.regionGroup}
                        {distances && st.areaName ? ` · ${st.areaName}` : ''}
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
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(st.id)}
                      aria-label={isFav ? `${st.name} 즐겨찾기 빼기` : `${st.name} 즐겨찾기`}
                      aria-pressed={isFav}
                      className="absolute right-1 top-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-inal-textSoft"
                    >
                      <Star className={`h-3.5 w-3.5 ${isFav ? 'text-inal-accent' : ''}`} fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  )}
                  </div>
                );
              })}
            </div>
            )}
          </div>
          ))}
          {(groups.length === 0 || groups.every((g) => g.items.length === 0)) && (
            <p className="py-6 text-center text-xs leading-relaxed text-inal-textMuted">
              찾는 지역이 없어요.
              <br />
              지금은 {stations.length}곳({stations.slice(0, 4).map((st) => st.name).join('·')}
              {stations.length > 4 ? ' 등' : ''})을 볼 수 있어요.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
