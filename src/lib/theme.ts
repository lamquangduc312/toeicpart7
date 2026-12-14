import { useEffect, useState } from "react";

const THEME_KEY = "toeicpart7-theme";
const LEGACY_ET24_KEY = "et24-dark-mode";
const THEME_EVENT = "toeic-theme-change";

function readStoredDark(): boolean {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    if (v === "dark") return true;
    if (v === "light") return false;
    return window.localStorage.getItem(LEGACY_ET24_KEY) === "1";
  } catch {
    return false;
  }
}

export function applyDocumentTheme(isDark: boolean): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.dataset["theme"] = isDark ? "dark" : "light";
}

export function useThemeMode(): { darkMode: boolean; toggleDarkMode: () => void } {
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const sync = () => {
      const next = readStoredDark();
      setDarkMode(next);
      applyDocumentTheme(next);
    };
    sync();
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggleDarkMode = () => {
    const next = !readStoredDark();
    try {
      window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      window.localStorage.setItem(LEGACY_ET24_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
    setDarkMode(next);
    applyDocumentTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return { darkMode, toggleDarkMode };
}
