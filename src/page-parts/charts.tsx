// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { BarChart3 } from "lucide-react";
import { ChartSeriesColors } from "@/components/chart-series-colors";
import { ChartsGrid } from "@/components/charts-grid";
import { chartCategories, chartItems } from "@/lib/reference-data";

export const simpleCount = chartItems.filter((chart) => chart.complexity === "simple").length;
export const advancedCount = chartItems.length - simpleCount;
