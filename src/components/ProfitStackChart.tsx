import { useMemo, useRef, useEffect } from "react";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from "chart.js";
import type { Expense, Income } from "@/types";
import { useLanguage } from "@/contexts/LanguageContext";
import { paletteColor, useChartTheme, withAlpha } from "@/lib/chartTheme";
// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);
interface IncomeBreakdownChartProps {
  income: Income[];
  expenses: Expense[];
}

const ProfitStackChart: React.FC<IncomeBreakdownChartProps> = ({
  income,
  expenses,
}) => {
  const { t } = useLanguage();
  const { theme } = useChartTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<ChartJS | null>(null);

  // Function to process data for the stacked chart
  const processChartData = (income: Income[], expenses: Expense[]) => {
    const profitsByYearAndCrop: {
      [year: string]: {
        [cropName: string]: { income: number; expense: number };
      };
    } = {};

    // Process income
    income.forEach((inc) => {
      const year = new Date(inc.income_date).getFullYear().toString();
      const cropName = inc.crops?.name || "Uncategorized";
      if (!profitsByYearAndCrop[year]) profitsByYearAndCrop[year] = {};
      if (!profitsByYearAndCrop[year][cropName])
        profitsByYearAndCrop[year][cropName] = { income: 0, expense: 0 };
      profitsByYearAndCrop[year][cropName].income += inc.sub_total;
    });

    // Process expenses
    expenses.forEach((exp) => {
      const year = new Date(exp.expense_date).getFullYear().toString();
      const cropName = exp.crops?.name || "Uncategorized";
      if (!profitsByYearAndCrop[year]) profitsByYearAndCrop[year] = {};
      if (!profitsByYearAndCrop[year][cropName])
        profitsByYearAndCrop[year][cropName] = { income: 0, expense: 0 };
      profitsByYearAndCrop[year][cropName].expense += exp.total;
    });

    const years = Object.keys(profitsByYearAndCrop).sort();
    const cropNames = [
      ...new Set([
        ...income.map((i) => i.crops?.name),
        ...expenses.map((e) => e.crops?.name),
      ]),
    ].filter(Boolean) as string[];

    // Create datasets for expenses and profit (stacked to show total income)
    const expenseDatasets = cropNames.map((cropName, index) => {
      const data = years.map((year) => {
        const yearData = profitsByYearAndCrop[year];
        if (yearData && yearData[cropName]) {
          return Math.round(yearData[cropName].expense * 100) / 100;
        }
        return 0;
      });

      return {
        label: `${cropName} - ${t('cost')}`,
        data,
        backgroundColor: withAlpha(paletteColor(index), 0.35), // ghost shade = cost
        borderSkipped: false,
        stack: cropName, // Stack by crop name
      };
    });

    const profitDatasets = cropNames.map((cropName, index) => {
      const data = years.map((year) => {
        const yearData = profitsByYearAndCrop[year];
        if (yearData && yearData[cropName]) {
          const profit = yearData[cropName].income - yearData[cropName].expense;
          return Math.round(Math.max(0, profit) * 100) / 100; // Only show positive profit
        }
        return 0;
      });

      return {
        label: `${cropName} - ${t('profitable')}`,
        data,
        backgroundColor: paletteColor(index), // solid = profit
        borderSkipped: false,
        stack: cropName, // Stack by crop name
      };
    });

    return {
      labels: years,
      datasets: [...expenseDatasets, ...profitDatasets],
    };
  };

  const chartData = useMemo(() => {
    return processChartData(income, expenses);
  }, [income, expenses]);

  useEffect(() => {
    if (canvasRef.current && chartData.labels.length > 0) {
      // Destroy existing chart if it exists
      if (chartRef.current) {
        chartRef.current.destroy();
      }

      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        chartRef.current = new ChartJS(ctx, {
          type: "bar",
          data: chartData,
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              title: { display: true, text: t("breakDownIncomePerYear") },
              legend: {
                position: "bottom",
                labels: {
                  generateLabels: function (chart: any) {
                    const cropNames = [
                      ...new Set(chart.data.datasets.map((d: any) => d.label?.split(" - ")[0])),
                    ] as string[];
                    return cropNames.map((cropName: string, index: number) => ({
                      text: cropName || "Unknown",
                      fillStyle: paletteColor(index),
                      strokeStyle: paletteColor(index),
                      lineWidth: 0,
                      pointStyle: "circle",
                      hidden: false,
                      index,
                    }));
                  },
                },
              },
              tooltip: {
                callbacks: {
                  label: (ctx: any) => `${ctx.dataset.label}: ฿${Number(ctx.parsed.y).toLocaleString()}`,
                },
              },
            },
            scales: {
              x: { stacked: true, grid: { display: false } },
              y: {
                stacked: true,
                beginAtZero: true,
                ticks: {
                  callback: (value: any) =>
                    new Intl.NumberFormat("en-US", { notation: "compact" }).format(Number(value)),
                },
              },
            },
            animation: {
              duration: 1000,
              easing: "easeInOutQuart",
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

  if (income.length === 0 && expenses.length === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        No income or expense data available
      </div>
    );
  }

  return (
    <div className="w-full h-[400px] relative">
      <canvas ref={canvasRef} />
    </div>
  );
};

export default ProfitStackChart;
