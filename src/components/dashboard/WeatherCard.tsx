import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  Sun,
  Umbrella,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { getWeather, type Weather, type WeatherCondition, type WeatherDay } from "@/services/weatherService";

const ICONS: Record<WeatherCondition, LucideIcon> = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  showers: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
};

const iconFor = (condition: WeatherCondition, isDay = true) => {
  if (!isDay && condition === "clear") return Moon;
  if (!isDay && condition === "partly") return CloudMoon;
  return ICONS[condition];
};

const isWet = (c: WeatherCondition) => ["drizzle", "rain", "showers", "storm"].includes(c);

/** One plain-language tip from the next few days, aimed at field work. */
const adviceKey = (days: WeatherDay[]) => {
  const rainSoon = days.slice(0, 3).some((d) => d.rainChance >= 60 || d.rainMm >= 5);
  if (rainSoon) return "dash.weatherAdviceRain";
  const weekRain = days.slice(0, 5).reduce((s, d) => s + d.rainMm, 0);
  if (weekRain < 1) return "dash.weatherAdviceDry";
  return "dash.weatherAdviceGood";
};

interface WeatherCardProps {
  latitude?: number | null;
  longitude?: number | null;
  placeName?: string;
  className?: string;
}

type State = { key: string; data?: Weather; error?: boolean };

const WeatherCard = ({ latitude, longitude, placeName, className }: WeatherCardProps) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const locale = language === "th" ? "th-TH" : "en-US";
  const hasSpot = latitude != null && longitude != null;
  const key = hasSpot ? `${latitude},${longitude}` : "";
  const [state, setState] = useState<State>({ key: "" });

  useEffect(() => {
    if (!hasSpot) return;
    let cancelled = false;
    getWeather(Number(latitude), Number(longitude))
      .then((data) => !cancelled && setState({ key, data }))
      .catch(() => !cancelled && setState({ key, error: true }));
    return () => {
      cancelled = true;
    };
  }, [hasSpot, latitude, longitude, key]);

  const shell = (children: React.ReactNode) => (
    <section className={cn("glass rounded-3xl border p-5", className)}>{children}</section>
  );

  if (!hasSpot) {
    return shell(
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-foreground/5">
            <CloudSun className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-semibold">{t("dash.weather")}</h2>
            <p className="text-xs text-muted-foreground">{t("dash.weatherNoLocation")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("/crops")}
          className="flex items-center gap-1.5 rounded-full border bg-foreground/5 !px-3 !py-2 text-xs hover:bg-foreground/10"
        >
          <MapPin className="h-3.5 w-3.5 text-primary" />
          {t("dash.weatherSetLocation")}
        </button>
      </div>
    );
  }

  const loading = state.key !== key;
  if (loading) {
    return shell(
      <div className="space-y-4">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (state.error || !state.data) {
    return shell(
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <CloudSun className="h-4 w-4" />
        {t("dash.weatherUnavailable")}
      </div>
    );
  }

  const { current, days } = state.data;
  const NowIcon = iconFor(current.condition, current.isDay);
  const today = days[0];
  const advice = adviceKey(days);
  const round = (n: number) => Math.round(n);

  return shell(
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-foreground/5">
            <CloudSun className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">{t("dash.weather")}</h2>
            {placeName && (
              <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 shrink-0 text-primary" />
                {placeName}
              </p>
            )}
          </div>
        </div>
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noreferrer"
          className="shrink-0 text-[10px] text-muted-foreground hover:text-foreground"
        >
          Open-Meteo
        </a>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center">
        {/* Now */}
        <div className="flex items-center gap-4">
          <NowIcon className="h-14 w-14 shrink-0 text-primary" strokeWidth={1.5} />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-5xl leading-none">{round(current.temp)}°</span>
              {today && (
                <span className="text-sm text-muted-foreground">
                  {round(today.tempMax)}° / {round(today.tempMin)}°
                </span>
              )}
            </div>
            <p className="mt-1 text-sm">
              {t(`dash.weatherCond.${current.condition}`)}
              <span className="text-muted-foreground">
                {" · "}
                {t("dash.weatherFeelsLike")} {round(current.feelsLike)}°
              </span>
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5" /> {round(current.humidity)}%
              </span>
              <span className="flex items-center gap-1">
                <Wind className="h-3.5 w-3.5" /> {round(current.windKmh)} km/h
              </span>
              <span className="flex items-center gap-1">
                <Umbrella className="h-3.5 w-3.5" /> {today ? `${today.rainChance}%` : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Next 7 days */}
        <ol className="grid grid-cols-7 gap-1">
          {days.map((d, i) => {
            const Icon = iconFor(d.condition);
            const label =
              i === 0
                ? t("dash.weatherToday")
                : new Date(`${d.date}T00:00:00`).toLocaleDateString(locale, { weekday: "short" });
            return (
              <li
                key={d.date}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-2xl py-2 text-center",
                  i === 0 && "bg-foreground/5"
                )}
              >
                <span className="text-[11px] text-muted-foreground">{label}</span>
                <Icon className={cn("h-5 w-5", isWet(d.condition) ? "text-sky-500" : "text-primary")} />
                <span className="text-sm leading-none">{round(d.tempMax)}°</span>
                <span className="text-[11px] leading-none text-muted-foreground">{round(d.tempMin)}°</span>
                {/* Rain chance bar */}
                <span className="mt-0.5 h-1 w-6 overflow-hidden rounded-full bg-foreground/10" title={`${d.rainChance}%`}>
                  <span className="block h-full rounded-full bg-sky-500" style={{ width: `${d.rainChance}%` }} />
                </span>
                <span className="text-[10px] leading-none text-muted-foreground">{d.rainChance}%</span>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="mt-4 rounded-2xl bg-foreground/5 px-3 py-2 text-xs">{t(advice)}</p>
    </>
  );
};

export default WeatherCard;
