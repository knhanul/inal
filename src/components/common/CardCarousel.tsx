import React, { useEffect, useId, useRef, useState } from 'react';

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
 * 카드 묶음을 세로로 쭉 내려 보는 피드.
 *
 * 예전에는 가로로 넘기는 캐러셀이라 카드 높이가 가장 긴 카드에 맞춰져 짧은 카드 아래가 비고,
 * 하단 탭·세그먼트·칩·화살표·점이 한 화면에 겹쳐 보였다. 이제는
 * - 카드는 제 높이대로 세로로 쌓이고,
 * - 위쪽 칩 줄은 그 카드로 바로 가는 바로가기 역할만 하며(헤더 아래에 붙어 따라옴),
 * - 화살표와 점은 없다.
 * 이름과 속성은 그대로 두어 각 화면 코드는 바꾸지 않아도 된다.
 * onIndexChange 는 화면에 가장 많이 보이는 카드가 바뀔 때 불린다(지연 불러오기·미리 불러오기용).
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
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);
  const chipRowRef = useRef<HTMLDivElement | null>(null);
  const chipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onIndexChangeRef = useRef(onIndexChange);
  onIndexChangeRef.current = onIndexChange;

  // 처음 열 때 다른 카드부터 보여 줘야 하면(공유 링크 등) 그 카드로 내려간다.
  useEffect(() => {
    if (initialIndex > 0) {
      const el = sectionRefs.current[initialIndex];
      if (el) el.scrollIntoView({ block: 'start' });
    }
    onIndexChangeRef.current?.(initialIndex);
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 화면에 보이는 카드를 따라 칩 강조를 옮긴다.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const ratios = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idx = Number((entry.target as HTMLElement).dataset.feedIndex);
          ratios.set(idx, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let best = -1;
        let bestRatio = 0;
        ratios.forEach((r, idx) => {
          if (r > bestRatio) {
            best = idx;
            bestRatio = r;
          }
        });
        if (best >= 0) {
          setActiveIndex((prev) => {
            if (prev !== best) onIndexChangeRef.current?.(best);
            return best;
          });
        }
      },
      { rootMargin: '-120px 0px -35% 0px', threshold: [0, 0.15, 0.35, 0.6, 1] }
    );
    sectionRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [totalCount]);

  // 강조된 칩이 칩 줄 밖에 있으면 칩 줄만 옆으로 옮긴다(페이지는 움직이지 않음).
  useEffect(() => {
    const row = chipRowRef.current;
    const chip = chipRefs.current[activeIndex];
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + chip.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollTo({ left: Math.max(0, left - 12), behavior: 'smooth' });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (jumpTo) goTo(jumpTo.index);
    // nonce 가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTo?.nonce]);

  if (totalCount === 0) return null;

  function goTo(idx: number) {
    const el = sectionRefs.current[idx];
    if (!el) return;
    setActiveIndex(idx);
    onIndexChangeRef.current?.(idx);
    const reduceMotion =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  const showChips = !!cardLabels && cardLabels.length > 1;

  return (
    <section aria-label={ariaLabel} className="flex w-full flex-col gap-3">
      {showChips && (
        <nav
          aria-label={`${ariaLabel} 바로가기`}
          className="sticky z-20 -mx-3.5 border-b border-inal-border/60 bg-inal-bg/95 px-3.5 py-2 backdrop-blur-md"
          style={{ top: 'calc(3.5rem + var(--safe-top))' }}
        >
          <div ref={chipRowRef} className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {cardLabels!.map((label, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={label + idx}
                  ref={(el) => {
                    chipRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-current={isActive ? 'true' : undefined}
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

      {validSlides.map((slide, idx) => (
        <section
          key={idx}
          id={`${baseId}-card-${idx}`}
          data-feed-index={idx}
          ref={(el) => {
            sectionRefs.current[idx] = el;
          }}
          aria-label={cardLabels?.[idx]}
          className="w-full"
          style={{ scrollMarginTop: showChips ? 'calc(6.75rem + var(--safe-top))' : 'calc(4rem + var(--safe-top))' }}
        >
          {slide}
        </section>
      ))}
    </section>
  );
};
