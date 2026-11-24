// PC view and phone view [P12]. "Auto" picks the PC view on a wide window. The choice is kept per
// device (localStorage), not in the synced settings: the phone and the PC each keep their own.
import { useEffect, useLayoutEffect, useState } from 'react';

export type ViewPref = 'auto' | 'pc' | 'phone';
export type View = 'pc' | 'phone';

const KEY = 'viewMode';
/** Window width from which "Auto" uses the PC view. */
export const PC_MIN_WIDTH = 1000;
const query = `(min-width: ${PC_MIN_WIDTH}px)`;

function readPref(): ViewPref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'pc' || v === 'phone' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

const wide = () => (typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : window.innerWidth >= PC_MIN_WIDTH);

export function useView(): { view: View; pref: ViewPref; setPref: (p: ViewPref) => void } {
  const [pref, setPrefState] = useState<ViewPref>(readPref);
  const [isWide, setWide] = useState(wide);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const view: View = pref === 'auto' ? (isWide ? 'pc' : 'phone') : pref;

  useLayoutEffect(() => {
    document.documentElement.dataset.view = view;
  }, [view]);

  return {
    view,
    pref,
    setPref: (p) => {
      setPrefState(p);
      try {
        if (p === 'auto') localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, p);
      } catch {
        // Private mode: the choice just won't survive a reload.
      }
    },
  };
}
