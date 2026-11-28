import { useQuery, useQueryClient } from '@tanstack/react-query';
import { WEATHER_ENDPOINTS } from '../api/endpoints';
import { fetchWeatherApi } from '../api/client';
import {
  getDevFallbackNow,
  getDevFallbackToday,
  getDevFallbackForecast,
  getDevFallbackForecastWind,
  getDevFallbackRegions,
  getDevFallbackStories,
  getDevFallbackSimilar,
  getDevFallbackRecords,
  getDevFallbackSeasons,
  getDevFallbackLife,
  getDevFallbackYearly,
  getDevFallbackRegionStats,
  getDevFallbackHighlights,
  getDevFallbackDateWeather,
  getDevFallbackDateBattle,
  getDevFallbackCalendarEvents,
  getDevFallbackDateSeries,
} from '../api/devFallback';
import type {
  ApiCalendarEventsResponse,
  ApiDateSeriesResponse,
  ApiRtNowResponse,
  ApiRtTodayResponse,
  ApiRtForecastResponse,
  ApiRtForecastWindResponse,
  ApiRtRegionsResponse,
  ApiRtRecordsResponse,
  ApiRtLifeResponse,
  ApiRtSimilarResponse,
  ApiRtStoriesResponse,
  ApiRtSeasonsResponse,
  ApiStatsYearlyResponse,
  ApiStatsRegionResponse,
  ApiStatsDateWeatherResponse,
  ApiStatsDateBattleResponse,
  ApiStatsHighlightsResponse,
  ApiStatsLifeHeatResponse,
  ApiStatsLifeWeekendResponse,
  BasisId,
} from '../types/api';

export const weatherQueryKeys = {
  now: (station: string) => ['weather', 'rt', 'now', station] as const,
  today: (station: string) => ['weather', 'rt', 'today', station] as const,
  forecast: (station: string) => ['weather', 'rt', 'forecast', station] as const,
  forecastWind: (station: string) => ['weather', 'rt', 'forecast-wind', station] as const,
  regions: () => ['weather', 'rt', 'regions'] as const,
  records: (station: string) => ['weather', 'rt', 'records', station] as const,
  life: (station: string) => ['weather', 'rt', 'life', station] as const,
  similar: (station: string) => ['weather', 'rt', 'similar', station] as const,
  stories: (station: string) => ['weather', 'rt', 'stories', station] as const,
  seasons: (station: string, basis: BasisId) => ['weather', 'rt', 'seasons', station, basis] as const,
  yearly: (station: string, metric: string) => ['weather', 'stats', 'yearly', station, metric] as const,
  regionStats: (stations: string) => ['weather', 'stats', 'region', stations] as const,
  dateWeather: (station: string, month: number, day: number, period: string = 'recent10') => ['weather', 'stats', 'date-weather', station, month, day, period] as const,
  lifeHeat: (station: string) => ['weather', 'stats', 'life-heat', station] as const,
  lifeWeekend: (station: string, from: number | null) => ['weather', 'stats', 'life-weekend', station, from] as const,
  dateBattle: (station: string, casesKey: string) => ['weather', 'stats', 'date-battle', station, casesKey] as const,
  highlights: (station: string) => ['weather', 'stats', 'highlights', station] as const,
  calendarEvents: (from: number, to: number) => ['weather', 'calendar', 'events', from, to] as const,
  dateSeries: (station: string, kind: string, label: string, from: number, to: number) =>
    ['weather', 'stats', 'date-series', station, kind, label, from, to] as const,
};

export function useRtNowQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.now(station),
    queryFn: () => fetchWeatherApi<ApiRtNowResponse>(WEATHER_ENDPOINTS.now(station), () => getDevFallbackNow(station)),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useRtTodayQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.today(station),
    queryFn: () => fetchWeatherApi<ApiRtTodayResponse>(WEATHER_ENDPOINTS.today(station), () => getDevFallbackToday(station)),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useRtForecastQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.forecast(station),
    queryFn: () => fetchWeatherApi<ApiRtForecastResponse>(WEATHER_ENDPOINTS.forecast(station), () => getDevFallbackForecast(station)),
    enabled,
    staleTime: 3 * 60 * 1000,
  });
}

export function useRtForecastWindQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.forecastWind(station),
    queryFn: () => fetchWeatherApi<ApiRtForecastWindResponse>(WEATHER_ENDPOINTS.forecastWind(station), () => getDevFallbackForecastWind(station)),
    enabled,
    staleTime: 3 * 60 * 1000,
  });
}

export function useRtRegionsQuery(enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.regions(),
    queryFn: () => fetchWeatherApi<ApiRtRegionsResponse>(WEATHER_ENDPOINTS.regions(), () => getDevFallbackRegions()),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useRtStoriesQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.stories(station),
    queryFn: () => fetchWeatherApi<ApiRtStoriesResponse>(WEATHER_ENDPOINTS.stories(station), () => getDevFallbackStories(station)),
    enabled,
    staleTime: 2 * 60 * 1000,
  });
}

export function useRtSimilarQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.similar(station),
    queryFn: () => fetchWeatherApi<ApiRtSimilarResponse>(WEATHER_ENDPOINTS.similar(station), () => getDevFallbackSimilar(station)),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRtRecordsQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.records(station),
    queryFn: () => fetchWeatherApi<ApiRtRecordsResponse>(WEATHER_ENDPOINTS.records(station), () => getDevFallbackRecords(station)),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRtSeasonsQuery(station: string, basis: BasisId, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.seasons(station, basis),
    queryFn: () => fetchWeatherApi<ApiRtSeasonsResponse>(WEATHER_ENDPOINTS.seasons(station, basis), () => getDevFallbackSeasons(station, basis)),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

export function useRtLifeQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.life(station),
    queryFn: () => fetchWeatherApi<ApiRtLifeResponse>(WEATHER_ENDPOINTS.life(station), () => getDevFallbackLife(station)),
    enabled,
    staleTime: 3 * 60 * 1000,
  });
}

export function useStatsYearlyQuery(station: string, metric = 'avg_temp', enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.yearly(station, metric),
    queryFn: () => fetchWeatherApi<ApiStatsYearlyResponse>(WEATHER_ENDPOINTS.yearly(station, metric), () => getDevFallbackYearly(station)),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

export function useStatsRegionQuery(stations = '108,159,184', enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.regionStats(stations),
    queryFn: () => fetchWeatherApi<ApiStatsRegionResponse>(WEATHER_ENDPOINTS.regionStats(stations), () => getDevFallbackRegionStats()),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

export function useStatsHighlightsQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.highlights(station),
    queryFn: () => fetchWeatherApi<ApiStatsHighlightsResponse>(WEATHER_ENDPOINTS.highlights(station), () => getDevFallbackHighlights(station)),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * 특정일(설날·추석·수능·학력고사) 달력. 지점과 무관하고 자주 바뀌지 않아 10분 동안 신선한 것으로 본다.
 * 카드가 보일 때만(enabled) 부르고, 한 번 받은 범위(from~to)를 화면에서 골라 쓴다.
 */
export function useCalendarEventsQuery(from: number, to: number, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.calendarEvents(from, to),
    queryFn: () =>
      fetchWeatherApi<ApiCalendarEventsResponse>(
        WEATHER_ENDPOINTS.calendarEvents(from, to),
        () => getDevFallbackCalendarEvents(from, to),
      ),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * 특정일(수능·학력고사·설날·추석) '해마다 실제 날짜' — 그해 실제 시행일의 날씨를 해마다 한 점으로 잇는다.
 * '날짜로 보는 날씨'처럼 월·일을 고정하지 않고, 서버가 달력으로 푼 그해 양력 날짜를 그대로 쓴다.
 * 달력·관측 자료라 하루 두어 번만 바뀌므로 10분 동안 신선한 것으로 본다.
 */
export function useStatsDateSeriesQuery(
  station: string,
  kind: string,
  label: string,
  from: number,
  enabled = true,
  to: number = new Date().getFullYear(),
) {
  return useQuery({
    queryKey: weatherQueryKeys.dateSeries(station, kind, label, from, to),
    queryFn: () =>
      fetchWeatherApi<ApiDateSeriesResponse>(
        WEATHER_ENDPOINTS.dateSeries(station, kind, label, from, to),
        () => getDevFallbackDateSeries(station, kind, label, from, to),
      ),
    enabled: enabled && Boolean(kind),
    staleTime: 10 * 60 * 1000,
  });
}

/** 더위가 더 일찍? (생활 속 날씨) — 질문 카드 한 장. 못 불러와도 다른 카드는 그대로 보여 주려고 실패해도 던지지 않는다. */
export function useStatsLifeHeatQuery(station: string, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.lifeHeat(station),
    queryFn: () => fetchWeatherApi<ApiStatsLifeHeatResponse>(WEATHER_ENDPOINTS.lifeHeat(station)),
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}

/** 주말에 비가 더 올까? — from 이 없으면 서버 기본(1990~), 있으면 그 해부터. */
export function useStatsLifeWeekendQuery(station: string, from: number | null, enabled = true) {
  return useQuery({
    queryKey: weatherQueryKeys.lifeWeekend(station, from),
    queryFn: () => fetchWeatherApi<ApiStatsLifeWeekendResponse>(WEATHER_ENDPOINTS.lifeWeekend(station, from ?? undefined)),
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}

export function useStatsDateWeatherQuery(station: string, month: number, day: number, enabled = true, period: 'recent10' | 'all' = 'recent10') {
  return useQuery({
    queryKey: weatherQueryKeys.dateWeather(station, month, day, period),
    queryFn: () => fetchWeatherApi<ApiStatsDateWeatherResponse>(WEATHER_ENDPOINTS.dateWeather(station, month, day, period), () => getDevFallbackDateWeather(station, month, day)),
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

export function useStatsDateBattleQuery(
  station: string,
  battleCases: Array<{ month: number; day: number }>,
  enabled = true,
) {
  const casesKey = battleCases.map((c) => `${c.month}-${c.day}`).join(',');
  const date1 = battleCases[0] ? `2000-${String(battleCases[0].month).padStart(2, '0')}-${String(battleCases[0].day).padStart(2, '0')}` : '2000-10-22';
  const date2 = battleCases[1] ? `2000-${String(battleCases[1].month).padStart(2, '0')}-${String(battleCases[1].day).padStart(2, '0')}` : '2000-05-05';
  return useQuery({
    queryKey: weatherQueryKeys.dateBattle(station, casesKey),
    queryFn: () =>
      fetchWeatherApi<ApiStatsDateBattleResponse>(
        WEATHER_ENDPOINTS.dateBattle(station, battleCases),
        () => getDevFallbackDateBattle(station, date1, date2),
      ),
    enabled: enabled && battleCases.length >= 2,
    staleTime: 10 * 60 * 1000,
  });
}

export function usePrefetchAdjacentCards(station: string) {
  const queryClient = useQueryClient();
  const prefetchTodayAdjacent = (activeIndex: number) => {
    if (activeIndex === 0) {
      queryClient.prefetchQuery({
        queryKey: weatherQueryKeys.stories(station),
        queryFn: () => fetchWeatherApi(WEATHER_ENDPOINTS.stories(station), () => getDevFallbackStories(station)),
        staleTime: 2 * 60 * 1000,
      });
    } else if (activeIndex === 1) {
      queryClient.prefetchQuery({
        queryKey: weatherQueryKeys.forecast(station),
        queryFn: () => fetchWeatherApi(WEATHER_ENDPOINTS.forecast(station), () => getDevFallbackForecast(station)),
        staleTime: 3 * 60 * 1000,
      });
    } else if (activeIndex >= 2) {
      queryClient.prefetchQuery({
        queryKey: weatherQueryKeys.similar(station),
        queryFn: () => fetchWeatherApi(WEATHER_ENDPOINTS.similar(station), () => getDevFallbackSimilar(station)),
        staleTime: 5 * 60 * 1000,
      });
    }
  };
  return { prefetchTodayAdjacent };
}
