import CropDetailPanel from "@/components/crops/CropDetailPanel";
import CropFormDialog from "@/components/crops/CropFormDialog";
import { cropImage } from "@/services/cropPhotoService";
import FieldMap from "@/components/crops/FieldMap";
import CropSharingPanel from "@/components/CropSharingPanel";
import EditModal from "@/components/EditModal";
import InvitationsPanel from "@/components/InvitationsPanel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useCropFilter } from "@/contexts/CropFilterContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useYearFilter } from "@/contexts/YearFilterContext";
import { cn, formatArea, getDuration } from "@/lib/utils";
import { getExpenses } from "@/services/expenseService";
import { getFertilizerPlans } from "@/services/fertilizerService";
import { getIncome } from "@/services/incomeService";
import type { Crop, Expense, FertilizerPlan, Income } from "@/types";
import {
  AlertCircle,
  ChevronRight,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPinOff,
  Plus,
  Search,
  Sprout,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

type Filter = "all" | "mine" | "shared" | "nolocation";

const useMediaQuery = (query: string) => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
};

const hasLocation = (c: Crop) => c.latitude != null && c.longitude != null;

const CropsPage = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { crops, loading, refreshCrops, setSelectedCropId } = useCropFilter();
  const { selectedYear, isAllYears } = useYearFilter();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const [income, setIncome] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [plans, setPlans] = useState<FertilizerPlan[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<"map" | "list">("map");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fitKey, setFitKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Crop | null>(null);
  const [sharing, setSharing] = useState<Crop | null>(null);

  useEffect(() => {
    Promise.all([getIncome(), getExpenses(), getFertilizerPlans()])
      .then(([i, e, p]) => {
        setIncome(i as unknown as Income[]);
        setExpenses(e as unknown as Expense[]);
        setPlans(p as unknown as FertilizerPlan[]);
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  // First-time users are sent here with a flag to open "Add crop" straight away
  useEffect(() => {
    if (sessionStorage.getItem("openCropModal") === "true") {
      sessionStorage.removeItem("openCropModal");
      setEditing(null);
      setFormOpen(true);
    }
  }, []);

  const counts = useMemo(
    () => ({
      all: crops.length,
      mine: crops.filter((c) => !c._shared).length,
      shared: crops.filter((c) => c._shared).length,
      nolocation: crops.filter((c) => !hasLocation(c)).length,
    }),
    [crops]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return crops.filter((c) => {
      if (filter === "mine" && c._shared) return false;
      if (filter === "shared" && !c._shared) return false;
      if (filter === "nolocation" && hasLocation(c)) return false;
      if (!q) return true;
      return [c.name, c.location, c.crop_type?.name].some((v) => v?.toLowerCase().includes(q));
    });
  }, [crops, filter, query]);

  const selected = crops.find((c) => c.id === selectedId) ?? null;
  const inYear = (d: string) => isAllYears || new Date(d).getFullYear() === selectedYear;
  const detailProps = selected && {
    crop: selected,
    income: income.filter((i) => i.crop_id === selected.id && inYear(i.income_date)),
    expenses: expenses.filter((e) => e.crop_id === selected.id && inYear(e.expense_date)),
    plans: plans.filter((p) => p.crop_id === selected.id),
    periodLabel: isAllYears ? t("cropsPage.allYears") : String(selectedYear),
    onEdit: () => {
      setEditing(selected);
      setFormOpen(true);
    },
    onShare: () => setSharing(selected),
    onPhotoChanged: refreshCrops,
    onError: setError,
    onOpenDashboard: () => {
      setSelectedCropId(selected.id);
      navigate("/");
    },
  };

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: t("cropsPage.all") },
    { id: "mine", label: t("cropsPage.mine") },
    { id: "shared", label: t("cropsPage.shared") },
    { id: "nolocation", label: t("cropsPage.noLocation") },
  ];

  const list = (
    <div className="space-y-2">
      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed p-8 text-center">
          <Sprout className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="font-medium">{crops.length === 0 ? t("cropsPage.empty") : t("cropsPage.noMatch")}</p>
          {crops.length === 0 && <p className="mt-1 text-sm text-muted-foreground">{t("cropsPage.emptyHint")}</p>}
        </div>
      ) : (
        visible.map((crop) => {
          const isSel = crop.id === selectedId;
          return (
            <button
              key={crop.id}
              type="button"
              onClick={() => setSelectedId(crop.id)}
              className={cn(
                "glass flex w-full items-center gap-3 rounded-2xl border !p-2.5 text-left transition-colors hover:bg-foreground/5",
                isSel && "ring-2 ring-primary"
              )}
            >
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-success/15">
                {cropImage(crop) ? (
                  <img src={cropImage(crop)!} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <Sprout className="absolute inset-0 m-auto h-6 w-6 text-success" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold">{crop.name}</span>
                  {crop._shared && (
                    <span className="shrink-0 rounded-full border px-1.5 py-px text-[10px] text-muted-foreground">
                      {t("cropsPage.sharedBadge")}
                    </span>
                  )}
                  {!hasLocation(crop) && <MapPinOff className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                </span>
                {crop.location && <span className="block truncate text-xs text-muted-foreground">{crop.location}</span>}
                <span className="mt-1 flex flex-wrap gap-1 text-[11px]">
                  {crop.area ? (
                    <span className="rounded-full bg-foreground/5 px-2 py-0.5">{formatArea(crop.area, language)}</span>
                  ) : null}
                  {crop.amount ? (
                    <span className="rounded-full bg-foreground/5 px-2 py-0.5">
                      {crop.amount.toLocaleString()} {t("cropsPage.trees")}
                    </span>
                  ) : null}
                  {crop.started_date ? (
                    <span className="rounded-full bg-foreground/5 px-2 py-0.5">
                      {getDuration(crop.started_date, "", language)}
                    </span>
                  ) : null}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          );
        })
      )}
    </div>
  );

  const map = (
    <div className="relative h-full overflow-hidden rounded-3xl border">
      <FieldMap crops={visible} selectedId={selectedId} onSelect={setSelectedId} fitKey={fitKey} />
      <button
        type="button"
        onClick={() => {
          setSelectedId(null);
          setFitKey((k) => k + 1);
        }}
        aria-label={t("cropsPage.fitAll")}
        title={t("cropsPage.fitAll")}
        className="glass absolute left-3 top-3 z-[500] flex h-10 w-10 items-center justify-center rounded-full border !p-0"
      >
        <LocateFixed className="h-4 w-4" />
      </button>
      {counts.nolocation > 0 && filter !== "nolocation" && (
        <button
          type="button"
          onClick={() => setFilter("nolocation")}
          className="glass absolute bottom-3 left-3 z-[500] flex items-center gap-1.5 rounded-full border !px-3 !py-1.5 text-xs"
        >
          <MapPinOff className="h-3.5 w-3.5" />
          {counts.nolocation} {t("cropsPage.notOnMapCount")}
        </button>
      )}
      {/* Desktop: details float over the map */}
      {isDesktop && detailProps && (
        <div className="glass absolute bottom-3 right-3 top-3 z-[500] w-[380px] overflow-y-auto rounded-3xl border p-3">
          <CropDetailPanel {...detailProps} onClose={() => setSelectedId(null)} />
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("cropsPage.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {crops.length} {t("cropsPage.fields")} · {t("cropsPage.subtitle")}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1.5 rounded-full bg-primary !px-4 !py-2 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_-8px_var(--glow)] hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          {t("addCrop")}
        </button>
      </header>

      <InvitationsPanel />

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="glass inline-flex shrink-0 rounded-full border p-1 lg:hidden">
          {(["map", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-full !px-4 !py-1.5 text-sm",
                view === v ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground"
              )}
            >
              {v === "map" ? <MapIcon className="h-4 w-4" /> : <List className="h-4 w-4" />}
              {t(v === "map" ? "cropsPage.map" : "cropsPage.list")}
            </button>
          ))}
        </div>
        <label className="glass flex min-w-0 flex-1 items-center gap-2 rounded-full border px-4 py-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("cropsPage.search")}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              "shrink-0 rounded-full border !px-3 !py-1.5 text-sm transition-colors",
              filter === f.id ? "border-transparent bg-foreground text-background" : "glass text-muted-foreground"
            )}
          >
            {f.label} <span className="opacity-60">{counts[f.id]}</span>
          </button>
        ))}
      </div>

      {/* Body */}
      {loading ? (
        <Skeleton className="h-[520px] rounded-3xl" />
      ) : isDesktop ? (
        <div className="grid h-[calc(100dvh-260px)] min-h-[560px] grid-cols-[minmax(300px,360px)_1fr] gap-4">
          <div className="overflow-y-auto pr-1">{list}</div>
          {map}
        </div>
      ) : view === "map" ? (
        <div className="h-[calc(100dvh-300px)] min-h-[420px]">{map}</div>
      ) : (
        list
      )}

      {/* Mobile: details in a bottom sheet */}
      {!isDesktop && (
        <Sheet open={!!detailProps} onOpenChange={(o) => !o && setSelectedId(null)}>
          <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto rounded-t-3xl border-t p-3 pb-8 [&>button:last-child]:hidden">
            <SheetTitle className="sr-only">{selected?.name}</SheetTitle>
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-foreground/20" />
            {detailProps && <CropDetailPanel {...detailProps} onClose={() => setSelectedId(null)} />}
          </SheetContent>
        </Sheet>
      )}

      <CropFormDialog
        isOpen={formOpen}
        crop={editing}
        onClose={() => setFormOpen(false)}
        onError={setError}
        onSaved={async (deleted) => {
          setFormOpen(false);
          if (deleted) setSelectedId(null);
          await refreshCrops();
          setFitKey((k) => k + 1);
        }}
      />

      <EditModal
        isOpen={!!sharing}
        onClose={() => setSharing(null)}
        onSave={() => setSharing(null)}
        onDelete={() => {}}
        showDelete={false}
        title={`${t("cropsPage.share")}: ${sharing?.name ?? ""}`}
      >
        {sharing && <CropSharingPanel cropId={sharing.id} cropName={sharing.name} />}
      </EditModal>
    </div>
  );
};

export default CropsPage;
