import DotNumber from "@/components/dashboard/DotNumber";
import HarvestBars from "@/components/dashboard/HarvestBars";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn, formatArea, getDuration } from "@/lib/utils";
import { CropPhotoError, cropImage, uploadCropPhoto } from "@/services/cropPhotoService";
import type { Crop, Expense, FertilizerPlan, Income } from "@/types";
import { useRef, useState } from "react";
import {
  Camera,
  CalendarDays,
  Loader2,
  Clock,
  LayoutDashboard,
  MapPin,
  MapPinOff,
  Pencil,
  Ruler,
  Share2,
  Sprout,
  TreePalm,
  X,
} from "lucide-react";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

interface CropDetailPanelProps {
  crop: Crop;
  income: Income[];
  expenses: Expense[];
  plans: FertilizerPlan[];
  /** Label for the period the money figures cover, e.g. "2026" or "All years". */
  periodLabel: string;
  onEdit: () => void;
  onShare: () => void;
  onOpenDashboard: () => void;
  /** Called after the photo was changed from the header camera button. */
  onPhotoChanged?: () => void | Promise<void>;
  onError?: (message: string) => void;
  onClose?: () => void;
  className?: string;
}

const Stat = ({ icon: Icon, label, value }: { icon: typeof Ruler; label: string; value: string }) => (
  <div className="rounded-2xl border bg-foreground/[0.03] p-3">
    <Icon className="mb-2 h-4 w-4 text-muted-foreground" />
    <div className="truncate text-sm font-semibold">{value}</div>
    <div className="text-[11px] text-muted-foreground">{label}</div>
  </div>
);

/** Everything about one crop: photo, facts, money, harvest and what's next. */
const CropDetailPanel = ({
  crop,
  income,
  expenses,
  plans,
  periodLabel,
  onEdit,
  onShare,
  onOpenDashboard,
  onPhotoChanged,
  onError,
  onClose,
  className,
}: CropDetailPanelProps) => {
  const { t, language } = useLanguage();
  const locale = language === "th" ? "th-TH" : "en-US";
  const image = cropImage(crop);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const changePhoto = async (file: File) => {
    setUploading(true);
    try {
      await uploadCropPhoto(crop, file);
      await onPhotoChanged?.();
    } catch (err) {
      if (err instanceof CropPhotoError) onError?.(t(`cropPhoto.${err.code}`));
      else onError?.(err instanceof Error ? err.message : t("cropPhoto.failed"));
    } finally {
      setUploading(false);
    }
  };
  const hasLocation = crop.latitude != null && crop.longitude != null;

  const totalIncome = income.reduce((s, i) => s + i.sub_total, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.total, 0);
  const net = totalIncome - totalExpenses;

  // Harvest per month, the 12 months up to the latest sale
  const latest = income.reduce<Date | null>((d, i) => {
    const x = new Date(i.income_date);
    return !d || x > d ? x : d;
  }, null);
  const end = latest ?? new Date();
  const totals = new Map<string, number>();
  for (const i of income) {
    const k = monthKey(new Date(i.income_date));
    totals.set(k, (totals.get(k) ?? 0) + (Number(i.amount) || 0));
  }
  const bars = Array.from({ length: 12 }, (_, n) => {
    const m = new Date(end.getFullYear(), end.getMonth() - 11 + n, 1);
    return { label: m.toLocaleDateString(locale, { month: "narrow" }), value: totals.get(monthKey(m)) ?? 0 };
  });
  const withData = bars.filter((b) => b.value > 0);
  const avg = withData.length ? withData.reduce((s, b) => s + b.value, 0) / withData.length : 0;
  const unit = income.find((i) => i.unit)?.unit || "kg";

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = plans
    .filter((p) => p.status !== "complete" && p.plan_date >= today)
    .sort((a, b) => a.plan_date.localeCompare(b.plan_date))
    .slice(0, 3);

  return (
    <div className={cn("flex flex-col", className)}>
      {/* Photo header */}
      <div className="relative h-40 shrink-0 overflow-hidden rounded-3xl">
        {image ? (
          <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(90%_90%_at_30%_20%,oklch(0.7_0.14_150),oklch(0.25_0.04_150))]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        {!crop._shared && (
          <>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              aria-label={image ? t("cropPhoto.change") : t("cropPhoto.add")}
              className="absolute left-3 top-3 flex h-8 items-center gap-1.5 rounded-full bg-black/40 !px-3 !py-0 text-xs text-white backdrop-blur hover:bg-black/60 disabled:opacity-70"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              <span>{uploading ? t("cropPhoto.uploading") : image ? t("cropPhoto.change") : t("cropPhoto.add")}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) changePhoto(file);
              }}
            />
          </>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 !p-0 text-white backdrop-blur hover:bg-black/60"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <div className="absolute inset-x-4 bottom-3 text-white">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-xl font-semibold">{crop.name}</h2>
            {crop._shared && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] backdrop-blur">
                {t("cropsPage.sharedBadge")}
              </span>
            )}
          </div>
          <p className="flex items-center gap-1 text-xs text-white/80">
            {hasLocation ? <MapPin className="h-3 w-3" /> : <MapPinOff className="h-3 w-3" />}
            {crop.location || (hasLocation ? `${crop.latitude!.toFixed(4)}, ${crop.longitude!.toFixed(4)}` : t("cropsPage.notOnMap"))}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-3 flex gap-2">
        {!crop._shared && (
          <>
            <button
              type="button"
              onClick={onEdit}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full border bg-foreground/5 !px-3 !py-2 text-sm hover:bg-foreground/10"
            >
              <Pencil className="h-4 w-4" /> {t("cropsPage.edit")}
            </button>
            <button
              type="button"
              onClick={onShare}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full border bg-foreground/5 !px-3 !py-2 text-sm hover:bg-foreground/10"
            >
              <Share2 className="h-4 w-4" /> {t("cropsPage.share")}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onOpenDashboard}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary !px-3 !py-2 text-sm font-semibold text-primary-foreground hover:brightness-105"
        >
          <LayoutDashboard className="h-4 w-4" /> {t("cropsPage.dashboard")}
        </button>
      </div>

      {/* Facts */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat icon={Ruler} label={t("cropsPage.area")} value={crop.area ? formatArea(crop.area, language) : "—"} />
        <Stat icon={TreePalm} label={t("cropsPage.trees")} value={crop.amount ? crop.amount.toLocaleString() : "—"} />
        <Stat
          icon={Clock}
          label={t("cropsPage.age")}
          value={crop.started_date ? getDuration(crop.started_date, "", language) || "—" : "—"}
        />
        <Stat
          icon={CalendarDays}
          label={t("cropsPage.planted")}
          value={
            crop.started_date
              ? new Date(crop.started_date).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })
              : "—"
          }
        />
      </div>

      {/* Money */}
      <div className="mt-4 rounded-2xl border p-4">
        <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>{t("cropsPage.money")}</span>
          <span className="rounded-full border px-2 py-0.5">{periodLabel}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { l: t("cropsPage.income"), v: totalIncome, c: "" },
            { l: t("cropsPage.expenses"), v: totalExpenses, c: "" },
            { l: t("cropsPage.net"), v: net, c: net >= 0 ? "text-success" : "text-destructive" },
          ].map((x) => (
            <div key={x.l} className="min-w-0">
              <DotNumber value={compact.format(x.v)} className={cn("text-2xl", x.c)} />
              <div className="text-[11px] text-muted-foreground">{x.l} ฿</div>
            </div>
          ))}
        </div>
      </div>

      {/* Harvest */}
      <div className="mt-4 rounded-2xl border p-4">
        <div className="mb-4 flex items-baseline justify-between">
          <span className="text-sm font-medium">{t("cropsPage.harvest12m")}</span>
          <span className="text-xs text-muted-foreground">
            {compact.format(withData.reduce((s, b) => s + b.value, 0))} {unit}
          </span>
        </div>
        <HarvestBars bars={bars} average={avg} averageLabel={`${t("dash.monthlyAvg")} ${compact.format(avg)}`} />
      </div>

      {/* Next fertilizer */}
      <div className="mt-4 rounded-2xl border p-4">
        <div className="mb-2 text-sm font-medium">{t("cropsPage.upcoming")}</div>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("dash.nothingPlanned")}</p>
        ) : (
          <ul className="space-y-2">
            {upcoming.map((p) => (
              <li key={p.id} className="flex items-center gap-3 text-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                  <Sprout className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {p.fertilizer_type || "—"}
                  {p.amount_kg ? <span className="text-muted-foreground"> · {p.amount_kg} kg</span> : null}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(p.plan_date).toLocaleDateString(locale, { day: "numeric", month: "short", year: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default CropDetailPanel;
