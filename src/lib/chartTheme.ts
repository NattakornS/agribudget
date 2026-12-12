import { Chart as ChartJS } from "chart.js";
import { useTheme } from "@/contexts/ThemeContext";

/** Series colours that sit well on the warm glass cards, amber first. */
export const CHART_PALETTE = [
  "#f5b544", // harvest amber
  "#6cc49a", // sage
  "#6aa7d8", // sky
  "#e07a4f", // clay
  "#b48ad6", // plum
  "#4fb3b0", // teal
  "#e8d08a", // wheat
  "#e58fa0", // rose
];

export const paletteColor = (i: number) => CHART_PALETTE[i % CHART_PALETTE.length];

/** Hex colour with alpha, e.g. withAlpha("#f5b544", 0.3). */
export const withAlpha = (hex: string, alpha: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

const TOKENS = {
  dark: {
    text: "#f5f3ef",
    muted: "#a8a29e",
    grid: "rgba(255, 255, 255, 0.07)",
    tooltipBg: "rgba(28, 25, 22, 0.94)",
    tooltipBorder: "rgba(255, 255, 255, 0.1)",
    surface: "#1f1c19",
  },
  light: {
    text: "#292524",
    muted: "#78716c",
    grid: "rgba(41, 37, 36, 0.08)",
    tooltipBg: "rgba(255, 255, 255, 0.96)",
    tooltipBorder: "rgba(41, 37, 36, 0.12)",
    surface: "#ffffff",
  },
};

export type ChartTokens = (typeof TOKENS)["dark"];

const applyDefaults = (c: ChartTokens) => {
  const d = ChartJS.defaults;
  d.font.family = '"Anuphan", "Itim", system-ui, sans-serif';
  d.font.size = 12;
  d.color = c.muted;
  d.borderColor = c.grid;

  d.scale.grid.color = c.grid;
  // Cartesian scales: no axis line, just the soft grid
  (d.scale as unknown as { border: { display: boolean } }).border.display = false;

  d.elements.bar.borderRadius = 6;
  d.elements.bar.borderWidth = 0;
  d.elements.line.tension = 0.35;
  d.elements.line.borderWidth = 2.5;
  d.elements.point.radius = 0;
  d.elements.point.hoverRadius = 5;
  d.elements.point.hitRadius = 12;
  d.elements.arc.borderColor = c.surface;
  d.elements.arc.borderWidth = 2;

  const legend = d.plugins.legend.labels;
  legend.usePointStyle = true;
  legend.pointStyle = "circle";
  legend.boxWidth = 8;
  legend.boxHeight = 8;
  legend.padding = 16;
  legend.color = c.muted;

  const title = d.plugins.title;
  title.color = c.text;
  title.font = { size: 14, weight: 600 };
  title.padding = { top: 0, bottom: 16 };

  const tip = d.plugins.tooltip;
  tip.backgroundColor = c.tooltipBg;
  tip.titleColor = c.text;
  tip.bodyColor = c.text;
  tip.borderColor = c.tooltipBorder;
  tip.borderWidth = 1;
  tip.padding = 12;
  tip.cornerRadius = 12;
  tip.boxPadding = 4;
  tip.usePointStyle = true;
};

/**
 * Applies the app's chart look to Chart.js and returns the current tokens.
 * Put `theme` in a chart's effect deps (or use it as a `key`) so it redraws when the theme changes.
 */
export const useChartTheme = () => {
  const { resolvedTheme } = useTheme();
  const tokens = TOKENS[resolvedTheme];
  applyDefaults(tokens);
  return { theme: resolvedTheme, tokens };
};
