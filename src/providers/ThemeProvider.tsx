import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";

type ThemeContextValue = {
  isDark: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
};

const THEME_STORAGE_KEY = "cms-theme";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function getStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";

  const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  return storedTheme === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(getStoredTheme);

  useEffect(() => {
    const themeClass = `theme-${theme}`;
    document.documentElement.classList.remove("theme-light", "theme-dark");
    document.documentElement.classList.add(themeClass);
    document.documentElement.style.colorScheme = theme;

    document.body.classList.remove("theme-light", "theme-dark");
    document.body.classList.add(themeClass);
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);

    return () => {
      document.documentElement.classList.remove("theme-light", "theme-dark");
      document.documentElement.style.colorScheme = "";
      document.body.classList.remove("theme-light", "theme-dark");
    };
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      isDark: theme === "dark",
      theme,
      toggleTheme: () => setTheme((currentTheme) => (currentTheme === "dark" ? "light" : "dark")),
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme debe usarse dentro de ThemeProvider.");
  }

  return context;
}
