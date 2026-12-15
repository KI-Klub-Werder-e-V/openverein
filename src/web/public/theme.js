// Before the first paint: the design chosen on this device (lib/theme.ts); without a choice the system setting counts.
try {
  var theme = localStorage.getItem('ov.theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch { /* storage blocked: system setting */ }
