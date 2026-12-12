import { useSyncExternalStore } from 'react';
import { ASOS_STATIONS, subscribeStations, stationsVersion } from '../api/endpoints';
import type { StationInfo } from '../types/domain';

/** 서버(/api/stations)에서 받은 활성 관측지점 목록. 받기 전·실패 시에는 기본 8곳. */
export function useStations(): StationInfo[] {
  useSyncExternalStore(subscribeStations, stationsVersion, stationsVersion);
  return ASOS_STATIONS;
}
