import CropProductivityChart from "@/components/CropProductivityChart";
import { cropImage } from "@/services/cropPhotoService";
import { ExpensePieChart } from "@/components/ExpensePieChart";
import { FertilizerUsageTable } from "@/components/FertilizerUsageTable";
import PriceAmountLineChart from "@/components/PriceAmountLineChart";
import ProfitStackChart from "@/components/ProfitStackChart";
import DotNumber from "@/components/dashboard/DotNumber";
import HarvestBars from "@/components/dashboard/HarvestBars";
import PriceTicks from "@/components/dashboard/PriceTicks";
import Waveform from "@/components/dashboard/Waveform";
import WeatherCard from "@/components/dashboard/WeatherCard";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCropFilter } from "@/contexts/CropFilterContext";
import { useYearFilter } from "@/contexts/YearFilterContext";
import { getCrops } from "@/services/cropService";
import { getExpenses } from "@/services/expenseService";
import { getFertilizerPlans } from "@/services/fertilizerService";
import { getIncome } from "@/services/incomeService";
import type { Crop, Expense, FertilizerPlan, Income } from "@/types";
import {
  Chart as ChartJS,
  registerables
} from "chart.js";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  MapPin,
  Plus,
  Sprout,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wheat,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";


ChartJS.register(...registerables);
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const fmt = (n: number, digits = 0) =>
  n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

/** Tiny glass panel used for the stat tiles inside the hero. */
const GlassTile = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className={cn("glass rounded-2xl border p-4", className)}>{children}</div>
);

const IconBubble = ({ children }: { children: React.ReactNode }) => (
  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-foreground/5">
    {children}
  </span>
);

const DashboardPage = () => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [income, setIncome] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [fertilizerPlan, setfertilizerPlan] = useState<FertilizerPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [incomeData, expensesData, cropsData, fertilizerPlanData] =
          await Promise.all([
            getIncome(),
            getExpenses(),
            getCrops(),
            getFertilizerPlans(),
          ]);
        setIncome(incomeData as unknown as Income[]);
        setExpenses(expensesData as unknown as Expense[]);
        setCrops(cropsData as unknown as Crop[]);
        setfertilizerPlan(fertilizerPlanData as unknown as FertilizerPlan[]);
        setError(null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const { selectedYear, isAllYears } = useYearFilter();
  const { selectedCropId, selectedCrop } = useCropFilter();

  // Filter data by year and crop
  const filteredIncome = useMemo(() => {
    let filtered = income;

    if (!isAllYears) {
      filtered = filtered.filter(
        (inc) => new Date(inc.income_date).getFullYear() === selectedYear
      );
    }

    if (selectedCropId) {
      filtered = filtered.filter((inc) => inc.crop_id === selectedCropId);
    }

    return filtered;
  }, [income, selectedYear, isAllYears, selectedCropId]);

  const filteredExpenses = useMemo(() => {
    let filtered = expenses;

    if (!isAllYears) {
      filtered = filtered.filter(
        (exp) => new Date(exp.expense_date).getFullYear() === selectedYear
      );
    }

    if (selectedCropId) {
      filtered = filtered.filter((exp) => exp.crop_id === selectedCropId);
    }

    return filtered;
  }, [expenses, selectedYear, isAllYears, selectedCropId]);

  const filteredFertilizerPlans = useMemo(() => {
    let filtered = fertilizerPlan;
    
    if (!isAllYears) {
      filtered = filtered.filter(
        (plan) => new Date(plan.plan_date).getFullYear() === selectedYear
      );
    }

    if (selectedCropId) {
      filtered = filtered.filter((plan) => plan.crop_id === selectedCropId);
    }

    return filtered;
  }, [fertilizerPlan, selectedYear, isAllYears, selectedCropId]);

  const totalIncome = filteredIncome.reduce((acc, curr) => acc + curr.sub_total, 0);
  const totalExpenses = filteredExpenses.reduce(
    (acc, curr) => acc + curr.total,
    0
  );

  // ---- Derived values for the overview ----
  const scopeCrops = selectedCropId ? crops.filter((c) => c.id === selectedCropId) : crops;
  // crops.area is stored in m²; 1 rai = 1,600 m²
  const totalArea = scopeCrops.reduce((sum, c) => sum + (Number(c.area) || 0), 0) / 1600;
  const totalTrees = scopeCrops.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const netProfit = totalIncome - totalExpenses;
  const margin = totalIncome > 0 ? Math.round((netProfit / totalIncome) * 100) : 0;
  const heroImage =
    (selectedCrop && cropImage(selectedCrop)) ??
    scopeCrops.map(cropImage).find(Boolean) ??
    null;

  const salesByDate = useMemo(
    () =>
      [...filteredIncome].sort(
        (a, b) => new Date(a.income_date).getTime() - new Date(b.income_date).getTime()
      ),
    [filteredIncome]
  );
  const latestSale = salesByDate[salesByDate.length - 1];
  const priced = salesByDate.filter((s) => Number(s.price) > 0);
  const priceSeries = priced.slice(-24).map((s) => Number(s.price));
  const lastPrice = priceSeries[priceSeries.length - 1] ?? 0;
  const prevPrice = priceSeries[priceSeries.length - 2] ?? lastPrice;
  const priceChange = prevPrice ? ((lastPrice - prevPrice) / prevPrice) * 100 : 0;
  const incomeWave = salesByDate.slice(-24).map((s) => s.sub_total);

  // Six months ending at the latest sale (or this month)
  const locale = language === "th" ? "th-TH" : "en-US";
  const harvest = useMemo(() => {
    const end = latestSale ? new Date(latestSale.income_date) : new Date();
    const months = Array.from({ length: 6 }, (_, i) => new Date(end.getFullYear(), end.getMonth() - 5 + i, 1));
    const totals = new Map<string, number>();
    for (const s of filteredIncome) {
      const k = monthKey(new Date(s.income_date));
      totals.set(k, (totals.get(k) ?? 0) + (Number(s.amount) || 0));
    }
    const bars = months.map((m) => ({
      label: m.toLocaleDateString(locale, { month: "short" }),
      value: totals.get(monthKey(m)) ?? 0,
    }));
    const withData = bars.filter((b) => b.value > 0);
    const average = withData.length ? withData.reduce((s, b) => s + b.value, 0) / withData.length : 0;
    return { bars, average };
  }, [filteredIncome, latestSale, locale]);
  const totalHarvested = filteredIncome.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const harvestUnit = latestSale?.unit || "kg";
  const lastMonthHarvest = harvest.bars[harvest.bars.length - 1]?.value ?? 0;
  const harvestUp = lastMonthHarvest >= harvest.average;
  const showTonnes = harvestUnit.toLowerCase() === "kg" && totalHarvested >= 1000;

  const nextPlan = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return fertilizerPlan
      .filter((p) => p.status !== "complete" && p.plan_date >= today)
      .filter((p) => !selectedCropId || p.crop_id === selectedCropId)
      .sort((a, b) => a.plan_date.localeCompare(b.plan_date))[0];
  }, [fertilizerPlan, selectedCropId]);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t("dash.goodMorning") : hour < 17 ? t("dash.goodAfternoon") : t("dash.goodEvening");
  const displayName =
    (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "";
  const placeLine = selectedCrop
    ? [selectedCrop.name, selectedCrop.location].filter(Boolean).join(" • ")
    : `${t("dash.allCrops")} • ${scopeCrops.length} ${t("dash.crops")}`;
  const dateLabel = new Date().toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  // Weather for the selected crop, else the first crop pinned on the map.
  const weatherSpot = [selectedCrop, ...scopeCrops].find(
    (c) => c?.latitude != null && c?.longitude != null
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64 rounded-full" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-[460px] rounded-3xl lg:col-span-2" />
          <div className="space-y-4">
            <Skeleton className="h-44 rounded-3xl" />
            <Skeleton className="h-44 rounded-3xl" />
            <Skeleton className="h-56 rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {greeting}
            {displayName && `, ${displayName}`}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            {placeLine}
          </p>
        </div>
        <span className="glass inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm">
          <CalendarDays className="h-4 w-4 text-primary" />
          {dateLabel}
        </span>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Hero: farm overview over the crop photo */}
        <section className="relative isolate flex min-h-[480px] flex-col justify-between overflow-hidden rounded-3xl border p-4 sm:p-6 lg:col-span-2">
          {heroImage ? (
            <img src={heroImage} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 -z-20 bg-[radial-gradient(90%_80%_at_50%_60%,oklch(0.6_0.14_70),oklch(0.2_0.02_60)_70%)]" />
          )}
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/75 via-black/25 to-black/80" />

          <div className="flex items-start justify-between gap-3 text-white">
            <div className="space-y-4">
              <div>
                <p className="text-sm text-white/80">{t("dash.farmOverview")}</p>
                <DotNumber
                  value={fmt(totalArea, totalArea % 1 ? 1 : 0)}
                  unit={t("rai")}
                  className="text-5xl text-white sm:text-6xl"
                  unitClassName="text-lg text-primary"
                />
              </div>
              <div className="glass inline-grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/10 py-3 !bg-black/35">
                {[
                  { v: String(scopeCrops.length).padStart(2, "0"), l: t("dash.crops") },
                  { v: compact.format(totalTrees), l: t("dash.trees") },
                  { v: String(filteredIncome.length), l: t("dash.sales") },
                ].map((s) => (
                  <div key={s.l} className="px-4 sm:px-6">
                    <div className=" text-2xl">{s.v}</div>
                    <div className="text-xs text-white/70">{s.l}</div>
                  </div>
                ))}
              </div>
            </div>
            <span
              className={cn(
                "glass inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs !bg-black/40",
                netProfit >= 0 ? "text-success" : "text-destructive"
              )}
            >
              <span className="h-2 w-2 rounded-full bg-current shadow-[0_0_8px_currentColor]" />
              {netProfit >= 0 ? t("dash.profitable") : t("dash.loss")}
            </span>
          </div>

          {/* Money tiles */}
          <div className="mt-6 grid grid-cols-2 gap-3 text-white sm:grid-cols-[1.6fr_1fr_1fr]">
            <GlassTile className="col-span-2 flex items-center justify-between gap-4 border-white/10 !bg-black/40 sm:col-span-1">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs text-white/75">
                  <TrendingUp className="h-3.5 w-3.5" /> {t("dash.income")}
                </p>
                <DotNumber value={compact.format(totalIncome)} unit="฿" className="text-3xl" unitClassName="text-white/70" />
              </div>
              <Waveform values={incomeWave} className="hidden flex-1 justify-end min-[400px]:flex [&>span]:bg-white [&>span:nth-child(-n+12)]:bg-white/35" />
            </GlassTile>
            <GlassTile className="border-white/10 !bg-black/40">
              <p className="mb-2 flex items-center gap-2 text-xs text-white/75">
                <TrendingDown className="h-3.5 w-3.5" /> {t("dash.expenses")}
              </p>
              <DotNumber value={compact.format(totalExpenses)} unit="฿" className="text-3xl" unitClassName="text-white/70" />
            </GlassTile>
            <GlassTile className="border-white/10 !bg-black/40">
              <p className="mb-2 flex items-center gap-2 text-xs text-white/75">
                <Wallet className="h-3.5 w-3.5" /> {t("dash.netProfit")}
              </p>
              <DotNumber
                value={compact.format(netProfit)}
                unit="฿"
                className={cn("text-3xl", netProfit < 0 && "text-destructive")}
                unitClassName="text-white/70"
              />
              <p className="mt-1 text-xs text-white/70">
                {margin}% {t("dash.margin")}
              </p>
            </GlassTile>
          </div>
        </section>

        {/* Right column */}
        <div className="grid gap-4">
          {/* Latest sale */}
          <section className="glass rounded-3xl border p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <IconBubble>
                  <Wheat className="h-4 w-4" />
                </IconBubble>
                <div>
                  <h2 className="font-semibold">{t("dash.latestSale")}</h2>
                  <p className="text-xs text-muted-foreground">
                    {latestSale
                      ? `${latestSale.crops?.name ?? ""} • ${new Date(latestSale.income_date).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}`
                      : t("dash.noSales")}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-xs text-muted-foreground">
                {latestSale ? `${fmt(Number(latestSale.amount) || 0)} ${latestSale.unit ?? ""}` : "—"}
              </p>
              <DotNumber
                value={latestSale ? fmt(Number(latestSale.price) || 0, 2) : "0.00"}
                unit={`฿/${latestSale?.unit || "kg"}`}
                className="text-5xl"
              />
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => navigate("/planner")}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-full border bg-foreground/5 !px-3 !py-2 text-left text-xs hover:bg-foreground/10"
              >
                <Sprout className="h-4 w-4 shrink-0 text-success" />
                <span className="truncate">
                  {nextPlan
                    ? `${nextPlan.fertilizer_type ?? t("dash.nextTask")} • ${new Date(nextPlan.plan_date).toLocaleDateString(locale, { day: "numeric", month: "short" })}`
                    : t("dash.nothingPlanned")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/income", { state: { newSale: true } })}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary !px-4 !py-2 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_-8px_var(--glow)] hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                {t("dash.recordSale")}
              </button>
            </div>
          </section>

          {/* Price trend */}
          <section className="glass rounded-3xl border p-5">
            <div className="mb-5 flex items-center gap-3">
              <IconBubble>
                <BarChart3 className="h-4 w-4" />
              </IconBubble>
              <h2 className="font-semibold">{t("dash.priceTrend")}</h2>
            </div>
            <PriceTicks values={priceSeries} />
            <div className="mt-4 flex items-end justify-between">
              <span className="text-sm text-muted-foreground">{t("dash.lastPrice")}</span>
              <span className="flex items-baseline gap-2">
                {priceSeries.length > 1 && (
                  <span
                    className={cn(
                      "flex items-center text-xs",
                      priceChange >= 0 ? "text-success" : "text-destructive"
                    )}
                  >
                    {priceChange >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {Math.abs(priceChange).toFixed(1)}%
                  </span>
                )}
                <span className="text-2xl">{fmt(lastPrice, 2)}</span>
              </span>
            </div>
          </section>

          {/* Harvest performance */}
          <section className="glass rounded-3xl border p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <IconBubble>
                  <Sprout className="h-4 w-4" />
                </IconBubble>
                <h2 className="font-semibold">{t("dash.harvest")}</h2>
              </div>
              {harvest.average > 0 && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
                    harvestUp
                      ? "border-success/30 bg-success/10 text-success"
                      : "border-primary/30 bg-primary/10 text-primary"
                  )}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {harvestUp ? t("dash.onTrack") : t("dash.belowAvg")}
                </span>
              )}
            </div>
            <div className="mb-4 mt-3">
              <DotNumber
                value={showTonnes ? fmt(totalHarvested / 1000, 1) : compact.format(totalHarvested)}
                unit={showTonnes ? "t" : harvestUnit}
                className="text-3xl"
              />
              <p className="text-sm text-muted-foreground">{t("dash.totalHarvested")}</p>
            </div>
            <HarvestBars
              bars={harvest.bars}
              average={harvest.average}
              averageLabel={`${t("dash.monthlyAvg")} ${compact.format(harvest.average)}`}
            />
          </section>
        </div>
      </div>

      <WeatherCard
        latitude={weatherSpot?.latitude}
        longitude={weatherSpot?.longitude}
        placeName={weatherSpot ? [weatherSpot.name, weatherSpot.location].filter(Boolean).join(" • ") : undefined}
      />

      {/* Existing analysis, restyled by the glass cards */}
      <h2 className="pt-2 text-lg font-semibold">{t("dash.moreInsights")}</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("profitByCropAndYear")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfitStackChart expenses={filteredExpenses} income={filteredIncome} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("expensesByCategory")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ExpensePieChart expenses={filteredExpenses} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("priceAmount")}</CardTitle>
          </CardHeader>
          <CardContent>
            <PriceAmountLineChart filteredIncome={filteredIncome} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("cropProductivity")}</CardTitle>
          </CardHeader>
          <CardContent>
            <CropProductivityChart incomeData={filteredIncome} crops={crops} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("fertilizerUsagePerTree")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FertilizerUsageTable fertilizerPlans={filteredFertilizerPlans} crops={crops} />
        </CardContent>
      </Card>
    </div>
  );
};
export default DashboardPage;
