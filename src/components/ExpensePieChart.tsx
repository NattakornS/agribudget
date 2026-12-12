import { useMemo } from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import type { Expense } from "@/types";
import { paletteColor, useChartTheme } from "@/lib/chartTheme";

ChartJS.register(ArcElement, Tooltip, Legend);

interface ExpensePieChartProps {
  expenses: Expense[];
}

export const ExpensePieChart = ({ expenses }: ExpensePieChartProps) => {
  const { theme } = useChartTheme();
  const chartData = useMemo(() => {
    // Group expenses by category
    const groupedExpenses = expenses.reduce((acc, expense) => {
      const categoryName = expense.categories?.name || "Uncategorized";
      if (!acc[categoryName]) {
        acc[categoryName] = 0;
      }
      acc[categoryName] += expense.total;
      return acc;
    }, {} as Record<string, number>);

    // Biggest slices first so the amber lead colour marks the largest cost
    const sorted = Object.entries(groupedExpenses).sort((a, b) => b[1] - a[1]);
    const categories = sorted.map(([name]) => name);
    const values = sorted.map(([, v]) => v);

    return {
      labels: categories,
      datasets: [
        {
          data: values,
          backgroundColor: categories.map((_, i) => paletteColor(i)),
          hoverOffset: 6,
        },
      ],
    };
  }, [expenses]);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "62%",
    plugins: {
      legend: {
        position: "bottom" as const,
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            const value = context.raw;
            const total = context.dataset.data.reduce(
              (a: number, b: number) => a + b,
              0
            );
            const percentage = ((value / total) * 100).toFixed(1);
            return `${context.label}: ${new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "THB",
            }).format(value)} (${percentage}%)`;
          },
        },
      },
    },
  };

  return (
    <div className="h-[400px] w-full">
      <Doughnut key={theme} data={chartData} options={options} />
    </div>
  );
};
