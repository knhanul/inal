import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Share2, Star, ChevronRight } from 'lucide-react';
import type { StoryCardViewModel, StoryDistChart } from '../../types/viewmodel';
import { markStoriesSeen, toggleSavedStory, useStoryProgress, isStorySaved } from '../../lib/storyProgress';
import { shareText, storyShareUrl } from '../../lib/share';
import { isValidNumber } from '../../api/mappers';

interface StoryViewerProps {
  stories: StoryCardViewModel[];
  startIndex?: number;
  stationId: string;
  stationName: string;
  onClose: () => void;
  /** 마지막 장의 '이야기 더 보기'(이야기 탭으로) */
  onMore?: () => void;
}

const fmt = (v: number | null, unit: string) => (isValidNumber(v) ? `${Math.round(v * 10) / 10}${unit}` : '-');

/** 이야기 후보의 분포 그림: 양 끝 = 가장 낮았던·높았던 값, 띠 = 보통 범위, 세로선 = 평균, 점 = 지금 */
const DistPicture: React.FC<{ d: StoryDistChart }> = ({ d }) => {
  const vals = [d.min, d.max, d.value, d.mean].filter(isValidNumber) as number[];
  if (vals.length < 2) return null;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  if (hi <= lo) return null;
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div className="mt-6 rounded-2xl bg-white/15 p-4">
      <p className="text-[12px] font-semibold text-white/80">
        {d.range ? `${d.range}년 같은 시기` : '과거 같은 시기'} {d.label}
        {isValidNumber(d.samples) ? ` · ${d.samples}개` : ''}
      </p>
      <div className="relative mt-4 h-3 rounded-full bg-white/25">
        {isValidNumber(d.p10) && isValidNumber(d.p90) && d.p90 > d.p10 && (
          <i className="absolute inset-y-0 rounded-full bg-white/50" style={{ left: `${pos(d.p10)}%`, width: `${pos(d.p90) - pos(d.p10)}%` }} />
        )}
        {isValidNumber(d.mean) && <i className="absolute -inset-y-1 w-0.5 bg-white" style={{ left: `${pos(d.mean)}%` }} />}
        {isValidNumber(d.value) && (
          <b className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-amber-400" style={{ left: `${pos(d.value)}%` }} />
        )}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-white/85 tabular-nums">
        <span>{fmt(d.min, d.unit)}{d.minDate ? ` (${d.minDate.slice(0, 4)})` : ''}</span>
        <span>평균 {fmt(d.mean, d.unit)}</span>
        <span>{fmt(d.max, d.unit)}{d.maxDate ? ` (${d.maxDate.slice(0, 4)})` : ''}</span>
      </div>
    </div>
  );
};

const BACKGROUNDS = [
  'from-[#0069FC] to-[#00A0F0]',
  'from-[#3A4FD8] to-[#6E8CFF]',
  'from-[#0E7490] to-[#22B8CF]',
  'from-[#4338CA] to-[#7C3AED]',
];

/** 오늘의 이야기를 전체 화면으로 한 장씩 넘겨 보는 화면(왼쪽·오른쪽 누르기, 좌우 쓸기, 방향키). */
export const StoryViewer: React.FC<StoryViewerProps> = ({ stories, startIndex = 0, stationId, stationName, onClose, onMore }) => {
  const total = stories.length + 1; // 마지막 장 = 더 보기
  const [idx, setIdx] = useState(Math.min(startIndex, total - 1));
  const [toast, setToast] = useState<string | null>(null);
  const progress = useStoryProgress();
  const touchX = useRef<number | null>(null);

  const go = useCallback((d: number) => setIdx((i) => Math.max(0, Math.min(total - 1, i + d))), [total]);

  useEffect(() => {
    const s = stories[idx];
    if (s) markStoriesSeen([s]);
  }, [idx, stories]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const story = stories[idx];
  const saved = story ? isStorySaved(story.id, progress) : false;

  const onShare = async () => {
    if (!story) return;
    const r = await shareText({ title: `이날 · ${stationName} ${story.title}`, text: story.summary, url: storyShareUrl(stationId) });
    if (r === 'copied') setToast('글을 복사했어요. 원하는 곳에 붙여 넣어 보세요');
    else if (r === 'failed') setToast('공유하지 못했어요');
  };

  const onSave = () => {
    if (!story) return;
    toggleSavedStory({ id: story.id, title: story.title, summary: story.summary, stationName });
    setToast(saved ? '저장을 취소했어요' : '이야기 탭 맨 아래에 저장했어요');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="오늘의 이야기 넘겨 보기"
      className="fixed inset-0 z-50 flex justify-center bg-black/60"
    >
      <div
        className={`relative flex h-full w-full max-w-[430px] flex-col bg-gradient-to-b ${BACKGROUNDS[idx % BACKGROUNDS.length]} text-white`}
        style={{ paddingTop: 'calc(var(--safe-top) + 10px)', paddingBottom: 'calc(var(--safe-bottom) + 16px)' }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        <div className="flex gap-1 px-3" aria-hidden="true">
          {/* 막대는 이야기 수만큼(마지막 '더 보기' 장은 막대 없이 모두 채움) — 위 'n/전체' 숫자와 칸 수를 맞춘다 */}
          {Array.from({ length: stories.length }).map((_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i <= idx ? 'bg-white' : 'bg-white/35'}`} />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between px-4">
          <span className="text-[13px] font-semibold text-white/90">
            {stationName} · {idx >= stories.length ? '이야기 더 보기' : `오늘의 이야기 ${idx + 1}/${stories.length}`}
          </span>
          <button type="button" onClick={onClose} aria-label="닫기" className="touch-target inline-flex items-center justify-center rounded-full">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="relative flex-1 overflow-y-auto px-6 pt-10">
          {story ? (
            <>
              <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-[12px] font-bold">{story.badgeText}</span>
              <h2 className="mt-4 text-[26px] font-extrabold leading-tight tracking-tight">{story.title}</h2>
              {story.highlightValue && <p className="mt-3 text-[34px] font-extrabold tabular-nums">{story.highlightValue}</p>}
              <p className="mt-4 text-[15px] leading-relaxed text-white/90">{story.summary}</p>
              {story.dist && <DistPicture d={story.dist} />}
            </>
          ) : (
            <div className="flex h-full flex-col justify-center pb-24">
              <button type="button" onClick={() => go(-1)} className="mb-6 self-start text-[13px] font-semibold text-white/80">‹ 앞 이야기로</button>
              <h2 className="text-[24px] font-extrabold leading-tight">오늘의 이야기를 다 봤어요</h2>
              <p className="mt-3 text-[15px] text-white/90">질문, 날짜, 기록으로 이 지역의 날씨 이야기를 더 볼 수 있어요.</p>
              {onMore && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onMore();
                  }}
                  className="mt-6 inline-flex items-center justify-center gap-1 rounded-full bg-white px-5 py-3 text-[15px] font-bold text-[#0050E0]"
                >
                  이야기 더 보기 <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
          {/* 화면 왼쪽·오른쪽을 누르면 이전·다음 장 */}
          {story && (
            <>
              <button type="button" aria-label="이전 이야기" onClick={() => go(-1)} className="absolute inset-y-0 left-0 w-1/4" />
              <button type="button" aria-label="다음 이야기" onClick={() => go(1)} className="absolute inset-y-0 right-0 w-1/4" />
            </>
          )}
        </div>

        {story && (
          <div className="flex items-center justify-center gap-3 px-6 pt-3">
            <button
              type="button"
              onClick={onSave}
              aria-pressed={saved}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white/20 py-3 text-[14px] font-bold"
            >
              <Star className={`h-4 w-4 ${saved ? 'fill-amber-300 text-amber-300' : ''}`} />
              {saved ? '저장됨' : '저장'}
            </button>
            <button
              type="button"
              onClick={onShare}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white py-3 text-[14px] font-bold text-[#0050E0]"
            >
              <Share2 className="h-4 w-4" />
              공유
            </button>
          </div>
        )}

        {toast && (
          <div role="status" className="absolute inset-x-6 bottom-24 rounded-xl bg-black/70 px-4 py-2.5 text-center text-[13px]">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
};
