import { useTheme } from "../providers/ThemeProvider";

export default function useChartTheme() {
  const { isDark } = useTheme();

  return {
    axis: isDark ? "#2d2d2d" : "#94a3b8",
    barFill: isDark ? "#3b82f6" : "#2563eb",
    barFillSecondary: isDark ? "#34d399" : "#0284c7",
    grid: isDark ? "#2d2d2d" : "#e2e8f0",
    label: isDark ? "#ffffff" : "#334155",
    tick: isDark ? "#888888" : "#94a3b8",
    tooltipBackground: isDark ? "#1e1e1e" : "#ffffff",
    tooltipBg: isDark ? "#1e1e1e" : "#ffffff",
    tooltipBorder: isDark ? "#2d2d2d" : "#e2e8f0",
    tooltipText: isDark ? "#ffffff" : "#1e293b",
  };
}
