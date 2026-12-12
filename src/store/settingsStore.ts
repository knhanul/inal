import { useState, useEffect, useCallback } from 'react';
import type { BasisId } from '../types/api';
import { ASOS_STATIONS } from '../api/endpoints';

export type FontScaleMode = 'normal' | 'large';

/** 지금 지점을 어떻게 골랐나: 기본값(서울) · 직접 고름 · 내 위치로 고름 */
export type StationSource = 'default' | 'manual' | 'geo';

export interface UserSettingsState {
  stationId: string;
  stationSource: StationSource;
  defaultStationId: string;
  recentStationIds: string[];
  /** 즐겨찾는 지점(별표). 지점이 많아져서 자주 보는 곳을 위에 모아 둔다 */
  favoriteStationIds: string[];
  basis: BasisId;
  fontScale: FontScaleMode;
  updatedAt: string;
}

export interface SettingsSyncAdapter {
  pullSettings: () => Promise<Partial<UserSettingsState> | null>;
  pushSettings: (state: UserSettingsState) => Promise<void>;
}

const STORAGE_KEY = 'inal:user-settings:v1';

const DEFAULT_SETTINGS: UserSettingsState = {
  stationId: '108',
  stationSource: 'default',
  defaultStationId: '108',
  recentStationIds: ['108', '159', '184'],
  favoriteStationIds: [],
  basis: 'all',
  fontScale: 'normal',
  updatedAt: new Date().toISOString(),
};

function isValidStationId(id: string | null | undefined): id is string {
  if (!id) return false;
  // 서버 목록을 받기 전에도 저장된 지점(예: 새로 늘어난 동두천 98)을 지우지 않게, 숫자 지점번호면 받아 둔다
  return ASOS_STATIONS.some((s) => s.id === id) || /^\d{2,3}$/.test(id);
}

function isValidBasis(basis: string | null | undefined): basis is BasisId {
  return basis === 'all' || basis === 'r10' || basis === 'r5';
}

export function loadUserSettings(): UserSettingsState {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const urlStn = urlParams.get('stn') || urlParams.get('station');
    const urlBasis = urlParams.get('basis');
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: Partial<UserSettingsState> = raw ? JSON.parse(raw) : {};

    const stationId = isValidStationId(urlStn)
      ? urlStn
      : isValidStationId(parsed.stationId)
      ? parsed.stationId
      : isValidStationId(parsed.defaultStationId)
      ? parsed.defaultStationId
      : DEFAULT_SETTINGS.stationId;

    const defaultStationId = isValidStationId(parsed.defaultStationId)
      ? parsed.defaultStationId
      : DEFAULT_SETTINGS.defaultStationId;

    const basis = isValidBasis(urlBasis)
      ? urlBasis
      : isValidBasis(parsed.basis)
      ? parsed.basis
      : DEFAULT_SETTINGS.basis;

    // 예전 저장값에는 stationSource가 없다: 서울 그대로면 기본값, 다른 곳이면 직접 고른 것으로 본다.
    const stationSource: StationSource =
      parsed.stationSource === 'manual' || parsed.stationSource === 'geo' || parsed.stationSource === 'default'
        ? parsed.stationSource
        : raw && (parsed.stationId && parsed.stationId !== DEFAULT_SETTINGS.stationId || parsed.defaultStationId && parsed.defaultStationId !== DEFAULT_SETTINGS.defaultStationId)
        ? 'manual'
        : 'default';

    const fontScale: FontScaleMode = parsed.fontScale === 'large' ? 'large' : 'normal';
    const recentRaw = Array.isArray(parsed.recentStationIds)
      ? parsed.recentStationIds.filter(isValidStationId)
      : DEFAULT_SETTINGS.recentStationIds;

    const favoriteStationIds = Array.isArray(parsed.favoriteStationIds)
      ? [...new Set(parsed.favoriteStationIds.filter(isValidStationId))].slice(0, 12)
      : [];

    return {
      stationId,
      stationSource,
      defaultStationId,
      recentStationIds: [stationId, ...recentRaw.filter((id) => id !== stationId)].slice(0, 5),
      favoriteStationIds,
      basis,
      fontScale,
      updatedAt: parsed.updatedAt || DEFAULT_SETTINGS.updatedAt,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let currentSettings: UserSettingsState = loadUserSettings();
const listeners = new Set<(state: UserSettingsState) => void>();
let remoteSyncAdapter: SettingsSyncAdapter | null = null;

export function registerSettingsSyncAdapter(adapter: SettingsSyncAdapter) {
  remoteSyncAdapter = adapter;
}

function persistAndNotify(next: UserSettingsState) {
  currentSettings = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  listeners.forEach((listener) => listener(next));
  if (remoteSyncAdapter) {
    remoteSyncAdapter.pushSettings(next).catch(() => {});
  }
}

export function useUserSettings() {
  const [settings, setSettings] = useState<UserSettingsState>(() => currentSettings);

  useEffect(() => {
    const handler = (next: UserSettingsState) => setSettings(next);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const selectStation = useCallback((stationId: string, source: StationSource = 'manual') => {
    if (!isValidStationId(stationId)) return;
    persistAndNotify({
      ...currentSettings,
      stationId,
      stationSource: source,
      recentStationIds: [stationId, ...currentSettings.recentStationIds.filter((id) => id !== stationId)].slice(0, 5),
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const setDefaultStation = useCallback((defaultStationId: string) => {
    if (!isValidStationId(defaultStationId)) return;
    persistAndNotify({
      ...currentSettings,
      defaultStationId,
      stationId: defaultStationId,
      stationSource: 'manual',
      recentStationIds: [defaultStationId, ...currentSettings.recentStationIds.filter((id) => id !== defaultStationId)].slice(0, 5),
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const setBasis = useCallback((basis: BasisId) => {
    if (!isValidBasis(basis)) return;
    persistAndNotify({ ...currentSettings, basis, updatedAt: new Date().toISOString() });
  }, []);

  const setFontScale = useCallback((fontScale: FontScaleMode) => {
    persistAndNotify({ ...currentSettings, fontScale, updatedAt: new Date().toISOString() });
  }, []);

  const toggleFavoriteStation = useCallback((stationId: string) => {
    if (!isValidStationId(stationId)) return;
    const favs = currentSettings.favoriteStationIds || [];
    const next = favs.includes(stationId) ? favs.filter((id) => id !== stationId) : [...favs, stationId].slice(0, 12);
    persistAndNotify({ ...currentSettings, favoriteStationIds: next, updatedAt: new Date().toISOString() });
  }, []);

  const resetSettings = useCallback(() => {
    persistAndNotify({ ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() });
  }, []);

  return { settings, selectStation, setDefaultStation, setBasis, setFontScale, toggleFavoriteStation, resetSettings };
}
