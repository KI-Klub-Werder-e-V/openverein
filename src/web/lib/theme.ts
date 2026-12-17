import { useEffect, useState } from 'react';

/** Remembered per device, like the folded rail; public/theme.js applies it before the first paint. */
const KEY = 'ov.theme';
const system = matchMedia('(prefers-color-scheme: dark)');
/** Browsers without light-dark() only have the light design (tokens.css): no switch there. */
const supported = CSS.supports('color', 'light-dark(#000, #fff)');
const isDark = () => (document.documentElement.dataset.theme ?? (system.matches ? 'dark' : 'light')) === 'dark';

/** Light or dark design, and the switch. Choosing what the system has anyway drops the choice: the app follows the system again. */
export function useTheme() {
  const [dark, setDark] = useState(isDark);
  useEffect(() => {
    const follow = () => setDark(isDark());
    system.addEventListener('change', follow);
    return () => system.removeEventListener('change', follow);
  }, []);
  function toggle() {
    const next = !isDark();
    const own = next === system.matches ? null : next ? 'dark' : 'light';
    if (own) document.documentElement.dataset.theme = own;
    else delete document.documentElement.dataset.theme;
    try {
      if (own) localStorage.setItem(KEY, own);
      else localStorage.removeItem(KEY);
    } catch { /* not remembered, still applied */ }
    setDark(next);
  }
  return { dark, toggle, supported, label: dark ? 'Helles Design' : 'Dunkles Design' };
}
