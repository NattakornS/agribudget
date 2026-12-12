import { useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Crop, FertilizerPlan } from "@/types";
import { useLanguage } from "@/contexts/LanguageContext";

interface FertilizerUsageTableProps {
  fertilizerPlans: FertilizerPlan[];
  crops: Crop[];
}

interface FertilizerUsage {
  year: number;
  cropName: string;
  totalFertilizer: number;
  treesAmount: number;
  fertilizerPerTree: number;
  fertilizerTypes: string[];
  completedPlans: number;
  totalPlans: number;
}

export const FertilizerUsageTable = ({
  fertilizerPlans,
  crops,
}: FertilizerUsageTableProps) => {
  const {t} = useLanguage()
  const fertilizerData = useMemo(() => {
    const cropsMap = new Map(crops.map((crop) => [crop.id, crop]));

    // First group by year and crop
    const usageByYearAndCrop = fertilizerPlans.reduce((acc, plan) => {
      const year = new Date(plan.plan_date).getFullYear();
      const cropId = plan.crop_id;
      const key = `${year}-${cropId}`;

      if (!acc[key]) {
        const crop = cropsMap.get(cropId);
        acc[key] = {
          year,
          cropName: plan.crops?.name || "",
          totalFertilizer: 0,
          treesAmount: crop?.amount || 0,
          fertilizerPerTree: 0,
          fertilizerTypes: [],
          completedPlans: 0,
          totalPlans: 0,
        };
      }

      acc[key].totalFertilizer += plan.amount_kg || 0;
      if (!acc[key].fertilizerTypes.includes(plan.fertilizer_type || "")) {
        acc[key].fertilizerTypes.push(plan.fertilizer_type || "");
      }
      acc[key].totalPlans++;
      if (plan.status === "complete") {
        acc[key].completedPlans++;
      }
      acc[key].fertilizerPerTree =
        acc[key].treesAmount > 0
          ? acc[key].totalFertilizer / acc[key].treesAmount
          : 0;

      return acc;
    }, {} as Record<string, FertilizerUsage>);

    // Convert to array and sort by year and crop name
    return Object.values(usageByYearAndCrop).sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return a.cropName.localeCompare(b.cropName);
    });
  }, [fertilizerPlans, crops]);

  if (fertilizerData.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-4">
        No fertilizer plans available
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border">
      <Table>
        <TableHeader>
          <TableRow className="bg-foreground/[0.03] hover:bg-foreground/[0.03]">
            <TableHead>{t("year")}</TableHead>
            <TableHead>{t("crop")}</TableHead>
            <TableHead className="text-right">{t("trees")}</TableHead>
            <TableHead className="text-right">{t("totalFertilizer")}</TableHead>
            <TableHead className="text-right">
              {t("fertilizerPerTree")}
            </TableHead>
            <TableHead className="text-right">{t("progress")}</TableHead>
            <TableHead>{t("fertilizerTypes")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fertilizerData.map((usage) => (
            <TableRow key={`${usage.year}-${usage.cropName}`}>
              <TableCell className="tabular-nums text-muted-foreground">{usage.year}</TableCell>
              <TableCell className="font-medium">{usage.cropName}</TableCell>
              <TableCell className="text-right">
                {usage.treesAmount.toLocaleString()}
              </TableCell>
              <TableCell className="text-right">
                {usage.totalFertilizer.toLocaleString()} kg
              </TableCell>
              <TableCell className="text-right">
                {usage.fertilizerPerTree.toFixed(2)} kg/tree
              </TableCell>
              <TableCell className="text-right">
                <div className="ml-auto flex w-28 items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${usage.totalPlans ? (usage.completedPlans / usage.totalPlans) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {usage.completedPlans}/{usage.totalPlans}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {usage.fertilizerTypes.filter(Boolean).map((type) => (
                    <span key={type} className="rounded-full border bg-foreground/5 px-2 py-0.5 text-xs">
                      {type}
                    </span>
                  ))}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
