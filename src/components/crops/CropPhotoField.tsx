import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { Camera, ImagePlus, Sprout, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** What the form should do with the photo on save. */
export type PhotoChange = { kind: "keep" } | { kind: "set"; file: File } | { kind: "remove" };

interface CropPhotoFieldProps {
  /** The crop's current own photo (image_url), if any. */
  currentUrl?: string | null;
  /** Shown when the crop has no own photo (crop type picture). */
  fallbackUrl?: string | null;
  value: PhotoChange;
  onChange: (change: PhotoChange) => void;
}

/** Photo picker for the crop form: preview, choose/replace (camera or gallery) and remove. */
const CropPhotoField = ({ currentUrl, fallbackUrl, value, onChange }: CropPhotoFieldProps) => {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Object URL for a newly picked file, revoked when it changes
  useEffect(() => {
    if (value.kind !== "set") {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const ownUrl = value.kind === "set" ? preview : value.kind === "remove" ? null : currentUrl;
  const shown = ownUrl || fallbackUrl;

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="group relative h-24 w-32 shrink-0 overflow-hidden rounded-2xl border bg-success/10 !p-0"
        aria-label={t("cropPhoto.choose")}
      >
        {shown ? (
          <img src={shown} alt="" className="h-full w-full object-cover" />
        ) : (
          <Sprout className="absolute inset-0 m-auto h-8 w-8 text-success" />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Camera className="h-5 w-5" />
        </span>
      </button>

      <div className="flex min-w-0 flex-col gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex items-center gap-1.5 rounded-full border bg-foreground/5 !px-3 !py-1.5 text-sm hover:bg-foreground/10"
        >
          <ImagePlus className="h-4 w-4" />
          {ownUrl ? t("cropPhoto.change") : t("cropPhoto.add")}
        </button>
        {ownUrl && (
          <button
            type="button"
            onClick={() => onChange(value.kind === "set" && !currentUrl ? { kind: "keep" } : { kind: "remove" })}
            className={cn(
              "flex items-center gap-1.5 rounded-full !px-3 !py-1.5 text-sm text-destructive hover:bg-destructive/10"
            )}
          >
            <Trash2 className="h-4 w-4" />
            {t("cropPhoto.remove")}
          </button>
        )}
        <p className="text-xs text-muted-foreground">{t("cropPhoto.hint")}</p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onChange({ kind: "set", file });
          e.target.value = "";
        }}
      />
    </div>
  );
};

export default CropPhotoField;
