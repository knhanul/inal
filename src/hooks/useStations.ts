import { useSyncExternalStore } from 'react';
import { ASOS_STATIONS, subscribeStations, stationsVersion, getStationById, hubIdOf, areaNameOf } from '../api/endpoints';
import type { StationInfo } from '../types/domain';

/** 서버(/api/stations)에서 받은 활성 관측지점 목록. 받기 전·실패 시에는 기본 8곳. */
export function useStations(): StationInfo[] {
  useSyncExternalStore(subscribeStations, stationsVersion, stationsVersion);
  return ASOS_STATIONS;
}

export interface AreaInfo {
  /** 고른 지점 */
  stationId: string;
  stationName: string;
  /** 이야기·지난 기록을 볼 권역 대표 지점 */
  hubId: string;
  hubName: string;
  areaName: string;
  /** 고른 지점이 대표 지점이 아니면 true(이때 '○○권 이야기' 안내를 붙인다) */
  usesHub: boolean;
}

/** 고른 지점의 권역 정보. 지점 목록이 바뀌면(서버 목록 도착) 다시 계산된다. */
export function useArea(stationId: string): AreaInfo {
  useStations();
  const st = getStationById(stationId);
  const hubId = hubIdOf(stationId);
  const hub = ASOS_STATIONS.find((s) => s.id === hubId);
  return {
    stationId,
    stationName: st.id === stationId ? st.name : stationId,
    hubId,
    hubName: hub?.name || hubId,
    areaName: areaNameOf(stationId),
    usesHub: hubId !== stationId,
  };
}
