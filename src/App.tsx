import React, { useState, useEffect, useCallback } from 'react';
import type { MainTabId, BottomSheetDetailPayload } from './types/viewmodel';
import { useUserSettings, type StationSource } from './store/settingsStore';
import { isExplicitDevFallbackEnabled } from './api/client';
import { AppShell } from './components/layout/AppShell';
import { Header } from './components/layout/Header';
import { BottomNavigation } from './components/layout/BottomNavigation';
import { RegionSelector } from './components/layout/RegionSelector';
import { SettingsSheet } from './components/layout/SettingsSheet';
import { DetailBottomSheet } from './components/common/DetailBottomSheet';
import { TodayPage } from './pages/TodayPage';
import { ForecastPage } from './pages/ForecastPage';
import { ComparePage } from './pages/ComparePage';
import { StoryPage } from './pages/StoryPage';
import { useRtStoriesQuery } from './hooks/useWeatherQueries';
import { useArea, useStations } from './hooks/useStations';
import { getStationById, resolveViewableStation, stationsVersion } from './api/endpoints';
import { InstallBanner } from './components/common/InstallBanner';
import { GeoStationPrompt } from './components/common/GeoStationPrompt';
import { mapApiStoriesToViewModels } from './api/mappers';
import { hasUnseenStories, useStoryProgress } from './lib/storyProgress';

const VALID_TABS: MainTabId[] = ['today', 'forecast', 'compare', 'story'];

function resolveInitialTab(): MainTabId {
  if (typeof window === 'undefined') return 'today';
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get('tab') as MainTabId | null;
  if (tabParam && VALID_TABS.includes(tabParam)) return tabParam;
  return 'today';
}

export const App: React.FC = () => {
  const { settings, selectStation, setDefaultStation, setBasis, setFontScale, toggleFavoriteStation, resetSettings } = useUserSettings();
  const [activeTab, setActiveTab] = useState<MainTabId>(resolveInitialTab);
  const [isRegionOpen, setIsRegionOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeDetail, setActiveDetail] = useState<BottomSheetDetailPayload | null>(null);
  // 새 이야기 표시: 본 적 없는 이야기(내용 해시 기준)가 있으면 하단 '이야기' 탭에 점
  // 새 이야기 표시도 이야기 탭과 같은 권역 대표 지점 기준
  const area = useArea(settings.stationId);
  const storiesQuery = useRtStoriesQuery(area.hubId, true);
  const progress = useStoryProgress();
  // 공유 링크 등으로 서버에서 꺼 둔 지점이 열리면 그 권역 대표 지점으로 바꿔 보여 주고 한 줄로 알린다.
  const stations = useStations();
  const stationsVer = stationsVersion(); // 목록 배열은 그대로 두고 내용만 바뀌므로 판 번호로 다시 확인
  const [stationNotice, setStationNotice] = useState<string | null>(null);
  const hasNewStory = hasUnseenStories(mapApiStoriesToViewModels(storiesQuery.data?.data), progress);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-font-scale', settings.fontScale);
    }
  }, [settings.fontScale]);

  useEffect(() => {
    const onPopState = () => {
      setActiveTab(resolveInitialTab());
      setActiveDetail(null);
      setIsRegionOpen(false);
      setIsSettingsOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectTab = useCallback(
    (nextTab: MainTabId) => {
      setActiveTab(nextTab);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', nextTab);
        url.searchParams.set('stn', settings.stationId);
        window.history.pushState({ tab: nextTab }, '', url.toString());
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [settings.stationId]
  );

  const handleSelectStation = useCallback(
    (nextStationId: string, source: StationSource = 'manual') => {
      selectStation(nextStationId, source);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('stn', nextStationId);
        window.history.replaceState({}, '', url.toString());
      }
    },
    [selectStation]
  );

  useEffect(() => {
    const r = resolveViewableStation(settings.stationId);
    if (r && r.id === settings.stationId) return;
    const nextId = r?.id || stations[0]?.id;
    if (!nextId || nextId === settings.stationId) return;
    const nextName = getStationById(nextId).name;
    setStationNotice(
      r?.offName
        ? `${r.offName} 관측소는 지금 볼 수 없어 가까운 ${nextName} 자료로 보여 드려요.`
        : `요청한 관측소를 찾지 못해 ${nextName} 자료로 보여 드려요.`
    );
    handleSelectStation(nextId, settings.stationSource);
  }, [stations, stationsVer, settings.stationId, settings.stationSource, handleSelectStation]);

  useEffect(() => {
    if (!stationNotice) return;
    const t = window.setTimeout(() => setStationNotice(null), 8000);
    return () => window.clearTimeout(t);
  }, [stationNotice]);

  return (
    <AppShell
      header={
        <Header
          stationId={settings.stationId}
          stationSource={settings.stationSource}
          basis={settings.basis}
          isDevFallbackActive={isExplicitDevFallbackEnabled()}
          onOpenRegionSelector={() => setIsRegionOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      }
      bottomNav={<BottomNavigation activeTab={activeTab} onSelectTab={handleSelectTab} dotTabs={hasNewStory ? ['story'] : []} />}
    >
      {stationNotice && (
        <p role="status" className="mb-2 rounded-2xl border border-inal-border bg-inal-surface px-3.5 py-2.5 text-[12px] leading-relaxed text-inal-text shadow-sm">
          {stationNotice}
        </p>
      )}
      {activeTab === 'today' && (
        <GeoStationPrompt stationId={settings.stationId} stationSource={settings.stationSource} onSelect={handleSelectStation} />
      )}
      {activeTab === 'today' && (
        <TodayPage
          stationId={settings.stationId}
          basis={settings.basis}
          onOpenDetail={setActiveDetail}
          onGoStoryTab={() => handleSelectTab('story')}
        />
      )}
      {activeTab === 'forecast' && <ForecastPage stationId={settings.stationId} basis={settings.basis} onOpenDetail={setActiveDetail} />}
      {activeTab === 'compare' && (
        <ComparePage
          stationId={settings.stationId}
          basis={settings.basis}
          onChangeBasis={setBasis}
          onSelectStation={handleSelectStation}
          onOpenDetail={setActiveDetail}
        />
      )}
      {activeTab === 'story' && <StoryPage stationId={settings.stationId} onOpenDetail={setActiveDetail} />}

      <InstallBanner />

      <RegionSelector
        isOpen={isRegionOpen}
        currentStationId={settings.stationId}
        recentStationIds={settings.recentStationIds}
        favoriteStationIds={settings.favoriteStationIds}
        onToggleFavorite={toggleFavoriteStation}
        onSelectStation={handleSelectStation}
        onClose={() => setIsRegionOpen(false)}
      />

      <SettingsSheet
        isOpen={isSettingsOpen}
        settings={settings}
        onChangeDefaultStation={setDefaultStation}
        onChangeBasis={setBasis}
        onChangeFontScale={setFontScale}
        onReset={resetSettings}
        onClose={() => setIsSettingsOpen(false)}
      />

      <DetailBottomSheet detail={activeDetail} onClose={() => setActiveDetail(null)} />
    </AppShell>
  );
};

export default App;
