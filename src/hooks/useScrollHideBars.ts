import { useState, useEffect, useRef } from 'react';
import type { AppView } from '@/types/navigation.types';

const SCROLL_TRACKED_IDS: readonly string[] = [
  'journal-overview-scroll',
  'journal-landing-scroll',
  'tasting-card-scroll',
  'tasting-card-section',
  'aroma-catalog-scroll',
];

/**
 * Smart mobile scroll visibility controller: hides the bottom nav & header
 * on downward scroll and reveals them on upward scroll or view transition.
 */
export function useScrollHideBars(activeView: AppView): boolean {
  const [isBottomBarVisible, setIsBottomBarVisible] = useState(true);
  const lastScrollTopRef = useRef(0);

  useEffect(() => {
    let ticking = false;

    const handleScroll = (e: Event) => {
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const scroller =
        target.id && SCROLL_TRACKED_IDS.includes(target.id)
          ? target
          : (target.closest?.('[id$="-scroll"]') as HTMLElement | null);

      if (!scroller || typeof scroller.scrollTop === 'undefined') return;

      const scrollTop = scroller.scrollTop;
      if (scrollTop < 0) return;

      if (!ticking) {
        window.requestAnimationFrame(() => {
          const delta = scrollTop - lastScrollTopRef.current;
          if (Math.abs(delta) >= 10) {
            if (delta > 0 && scrollTop > 30) {
              setIsBottomBarVisible((prev) => (prev ? false : prev));
            } else if (delta < 0) {
              setIsBottomBarVisible((prev) => (!prev ? true : prev));
            }
            lastScrollTopRef.current = scrollTop;
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, []);

  useEffect(() => {
    lastScrollTopRef.current = 0;
    const frame = window.requestAnimationFrame(() => {
      setIsBottomBarVisible(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeView]);

  return isBottomBarVisible;
}
