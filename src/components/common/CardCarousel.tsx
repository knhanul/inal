import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

interface CardCarouselProps {
  children: React.ReactNode[];
  cardLabels?: string[];
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  ariaLabel?: string;
  /** 다른 곳에서 '이 카드로 가기'를 부탁할 때(nonce 가 바뀔 때마다 이동) */
  jumpTo?: { index: number; nonce: number } | null;
}

/**
 * 옆으로 밀어 넘기는 카드 묶음 + 위쪽 칩 바로가기.
 *
 * - 카드는 손가락으로 옆으로 밀면 한 장씩 넘어가고(브라우저 기본 스크롤 스냅), 칩을 눌러도 그 카드로 간다.
 *   칩 강조와 카드 위치는 늘 같이 움직인다.
 * - 묶음 높이는 '지금 보이는 카드' 높이에 맞춘다. 가장 긴 카드에 맞추지 않으므로 짧은 카드 아래가 비지 않는다.
 * - 칩 줄은 헤더 바로 아래에 붙어 따라온다. 감싸는 요소가 overflow-x:hidden 이면 붙는 기준이 화면이 아니라
 *   그 요소가 되어 칩이 3.5rem 아래로 밀려 내려가 헤더와 칩 사이가 비고 첫 카드 머리를 가렸다
 *   (AppShell·body 는 overflow-x:clip 으로 바꿈).
 * - 카드 안의 가로 스크롤(12시간 칩 등)은 끝에 닿아도 카드가 넘어가지 않게 막는다(index.css .card-track).
 */
export const CardCarousel: React.FC<CardCarouselProps> = ({
  children,
  cardLabels,
  initialIndex = 0,
  onIndexChange,
  ariaLabel = '날씨 카드 목록',
  jumpTo,
}) => {
  const validSlides = React.Children.toArray(children);
  const totalCount = validSlides.length;
  const baseId = useId().replace(/:/g, '');
  const [activeIndex, setActiveIndex] = useState(() => Math.min(Math.max(initialIndex, 0), Math.max(totalCount - 1, 0)));
  const [trackHeight, setTrackHeight] = useState<number | undefined>(undefined);
  const rootRef = useRef<HTMLElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const chipRowRef = useRef<HTMLDivElement | null>(null);
  const chipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeRef = useRef(activeIndex);
  const onIndexChangeRef = useRef(onIndexChange);
  onIndexChangeRef.current = onIndexChange;

  const reduceMotion = () =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  /** 카드가 바뀌었을 때: 페이지가 앞 카드 중간까지 내려가 있으면 새 카드 머리가 보이도록 올린다. */
  const revealTop = useCallback(() => {
    const track = trackRef.current;
    if (!track || typeof window === 'undefined') return;
    const header = document.querySelector('header');
    const offset = (header?.getBoundingClientRect().height ?? 56) + (navRef.current?.offsetHeight ?? 0) + 8;
    const top = track.getBoundingClientRect().top;
    if (top < offset - 1) window.scrollBy({ top: top - offset, behavior: reduceMotion() ? 'auto' : 'smooth' });
  }, []);

  const select = useCallback(
    (idx: number) => {
      if (idx === activeRef.current) return;
      activeRef.current = idx;
      setActiveIndex(idx);
      onIndexChangeRef.current?.(idx);
      revealTop();
    },
    [revealTop]
  );

  /** 칩·점프: 트랙을 그 카드로 옮긴다. */
  const goTo = useCallback(
    (idx: number, smooth = true) => {
      const track = trackRef.current;
      if (!track) return;
      const clamped = Math.min(Math.max(idx, 0), totalCount - 1);
      track.scrollTo({ left: clamped * track.clientWidth, behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' });
      select(clamped);
    },
    [select, totalCount]
  );

  // 처음: 공유 링크 등으로 다른 카드부터 보여 줘야 하면 그 자리로(움직임 없이).
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (track && activeRef.current > 0) track.scrollLeft = activeRef.current * track.clientWidth;
    onIndexChangeRef.current?.(activeRef.current);
  }, []);

  // 손가락으로 밀었을 때: 가장 가까운 카드를 지금 카드로.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const w = track.clientWidth || 1;
        const idx = Math.min(Math.max(Math.round(track.scrollLeft / w), 0), totalCount - 1);
        if (idx !== activeRef.current) select(idx);
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      track.removeEventListener('scroll', onScroll);
    };
  }, [select, totalCount]);

  // 창 너비가 바뀌면(화면 회전 등) 지금 카드 자리를 다시 맞춘다.
  useEffect(() => {
    const onResize = () => {
      const track = trackRef.current;
      if (track) track.scrollLeft = activeRef.current * track.clientWidth;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 묶음 높이 = 지금 카드 높이(카드 내용이 불러와져 길어지면 따라감).
  useEffect(() => {
    const el = slideRefs.current[activeIndex];
    if (!el) return;
    const measure = () => setTrackHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeIndex, totalCount]);

  // 강조된 칩이 칩 줄 밖에 있으면 칩 줄만 옆으로 옮긴다.
  useEffect(() => {
    const row = chipRowRef.current;
    const chip = chipRefs.current[activeIndex];
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + chip.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollTo({ left: Math.max(0, left - 12), behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (jumpTo) goTo(jumpTo.index);
    // nonce 가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTo?.nonce]);

  if (totalCount === 0) return null;

  const showChips = !!cardLabels && cardLabels.length > 1;

  return (
    <section ref={rootRef} aria-label={ariaLabel} aria-roledescription="carousel" className="flex w-full flex-col gap-2">
      {showChips && (
        <nav
          ref={navRef}
          aria-label={`${ariaLabel} 바로가기`}
          className="sticky z-20 -mx-3.5 bg-inal-bg/95 px-3.5 py-1.5 backdrop-blur-md"
          style={{ top: 'calc(3.5rem + var(--safe-top))' }}
        >
          <div ref={chipRowRef} className="no-scrollbar flex items-center gap-1.5 overflow-x-auto" role="tablist">
            {cardLabels!.map((label, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={label + idx}
                  ref={(el) => {
                    chipRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`${baseId}-card-${idx}`}
                  onClick={() => goTo(idx)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-inal-text text-white shadow-sm'
                      : 'border border-inal-border bg-inal-surface text-inal-textMuted hover:text-inal-text'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <div
        ref={trackRef}
        className="card-track no-scrollbar -mx-3.5 flex snap-x snap-mandatory items-start overflow-x-auto overflow-y-hidden"
        style={{ height: trackHeight, transition: 'height 200ms ease' }}
      >
        {validSlides.map((slide, idx) => (
          <div
            key={idx}
            id={`${baseId}-card-${idx}`}
            role="tabpanel"
            aria-roledescription="slide"
            aria-label={`${cardLabels?.[idx] ?? `카드 ${idx + 1}`} (${idx + 1}/${totalCount})`}
            ref={(el) => {
              slideRefs.current[idx] = el;
            }}
            className="w-full shrink-0 snap-start snap-always px-3.5 pb-1.5"
          >
            {slide}
          </div>
        ))}
      </div>
    </section>
  );
};
