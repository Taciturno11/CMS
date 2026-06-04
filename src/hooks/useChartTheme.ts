import { useTheme } from "../providers/ThemeProvider";

export default function useChartTheme() {
  const { isDark } = useTheme();

  return {
    axis: isDark ? "#94a3b8" : "#64748b",
    grid: isDark ? "#334155" : "#e2e8f0",
    label: isDark ? "#e2e8f0" : "#334155",
    tooltipBackground: isDark ? "#0f172a" : "#ffffff",
    tooltipBorder: isDark ? "#334155" : "#e2e8f0",
    tooltipText: isDark ? "#e2e8f0" : "#334155",
  };
}
