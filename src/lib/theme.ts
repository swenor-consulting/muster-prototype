import { useLayoutEffect, useState } from 'react';

const themeStorage = 'muster-prototype-theme';
function initialTheme() {
  const stored = localStorage.getItem(themeStorage);
  return stored === 'dark' || stored === 'light' ? stored : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);
  const dark = theme === 'dark';
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  function toggleTheme() {
    const next = dark ? 'light' : 'dark';
    localStorage.setItem(themeStorage, next);
    setTheme(next);
  }
  return { dark, toggleTheme };
}
