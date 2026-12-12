import { useMemo, useRef, useEffect } from "react";
import * as Chart from "chart.js";
import type { Income } from "@/types";
import { useLanguage } from "@/contexts/LanguageContext";
import { CHART_PALETTE, useChartTheme, withAlpha } from "@/lib/chartTheme";

const AMOUNT_COLOR = CHART_PALETTE[1]; // sage
const PRICE_COLOR = CHART_PALETTE[0]; // amber

interface PriceAmountLineChartProps {
  filteredIncome: Income[];
}
// Register Chart.js components
Chart.Chart.register(
  Chart.CategoryScale,
  Chart.LinearScale,
  Chart.PointElement,
  Chart.LineElement,
  Chart.Title,
  Chart.Tooltip,
  Chart.Legend,
  Chart.Filler
);
const PriceAmountLineChart: React.FC<PriceAmountLineChartProps> = ({
  filteredIncome,
}) => {
  const { t } = useLanguage();
  const { theme } = useChartTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart.Chart | null>(null);

  const chartData = useMemo(() => {
    // Sort income by date
    const sortedIncome = [...filteredIncome].sort(
      (a, b) =>
        new Date(a.income_date).getTime() - new Date(b.income_date).getTime()
    );

    // Group data by date and calculate averages if multiple entries per date
    const groupedData: {
      [date: string]: {
        totalAmount: number;
        totalPrice: number;
        count: number;
      };
    } = {};

    sortedIncome.forEach((income) => {
      const date = new Date(income.income_date).toLocaleDateString();

      if (!groupedData[date]) {
        groupedData[date] = { totalAmount: 0, totalPrice: 0, count: 0 };
      }

      groupedData[date].totalAmount += income.amount;
      groupedData[date].totalPrice += income.price;
      groupedData[date].count += 1;
    });

    const dates = Object.keys(groupedData);
    const amounts = dates.map(
      (date) => Math.round(groupedData[date].totalAmount * 100) / 100
    );
    const avgPrices = dates.map(
      (date) =>
        Math.round(
          (groupedData[date].totalPrice / groupedData[date].count) * 100
        ) / 100
    );

    return {
      labels: dates,
      datasets: [
        {
          label: `${t("totalAmount")} (${filteredIncome[0]?.unit || " "})`,
          data: amounts,
          borderColor: AMOUNT_COLOR,
          backgroundColor: (ctx: any) => {
            const { chart } = ctx;
            if (!chart.chartArea) return withAlpha(AMOUNT_COLOR, 0.15);
            const g = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
            g.addColorStop(0, withAlpha(AMOUNT_COLOR, 0.35));
            g.addColorStop(1, withAlpha(AMOUNT_COLOR, 0));
            return g;
          },
          fill: true,
          yAxisID: "y",
          pointBackgroundColor: AMOUNT_COLOR,
        },
        {
          label: `${t("averagePricePerUnit")}`,
          data: avgPrices,
          borderColor: PRICE_COLOR,
          backgroundColor: PRICE_COLOR,
          yAxisID: "y1",
          pointBackgroundColor: PRICE_COLOR,
        },
      ],
    };
  }, [filteredIncome]);

  useEffect(() => {
    if (canvasRef.current) {
      // Destroy existing chart if it exists
      if (chartRef.current) {
        chartRef.current.destroy();
      }

      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        chartRef.current = new Chart.Chart(ctx, {
          type: "line",
          data: chartData,
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
              mode: "index",
              intersect: false,
            },
            plugins: {
              title: { display: true, text: t("incomeVsAmountChart") },
              legend: { position: "bottom" },
              tooltip: {
                callbacks: {
                  label: function (context: any) {
                    const label = context.dataset.label || "";
                    return `${label}: ${Number(context.parsed.y.toFixed(2)).toLocaleString()}`;
                  },
                },
              },
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
              },
              y: {
                type: "linear",
                position: "left",
                title: {
                  display: true,
                  text: `${t("totalAmount")} (${filteredIncome[0]?.unit || " "})`,
                  color: AMOUNT_COLOR,
                },
                ticks: {
                  color: AMOUNT_COLOR,
                  callback: (value: any) =>
                    new Intl.NumberFormat("en-US", { notation: "compact" }).format(Number(value)),
                },
              },
              y1: {
                type: "linear",
                position: "right",
                title: { display: true, text: `${t("averagePricePerUnit")} (฿)`, color: PRICE_COLOR },
                ticks: {
                  color: PRICE_COLOR,
                  callback: (value: any) => Number(value).toFixed(2),
                },
                grid: { drawOnChartArea: false },
              },
            },
          },
        });
      }
    }

    // Cleanup function
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [chartData, theme]);

  if (filteredIncome.length === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        No income data available for the selected filters
      </div>
    );
  }

  return (
    <div className="w-full h-[400px] relative">
      <canvas ref={canvasRef} />
    </div>
  );
};

export default PriceAmountLineChart;
