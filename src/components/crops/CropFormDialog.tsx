import CropMap from "@/components/CropMap";
import EditModal from "@/components/EditModal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { convertFromSqm, convertToSqm } from "@/lib/utils";
import { createCrop, deleteCrop, updateCrop } from "@/services/cropService";
import { CropPhotoError, removeCropPhoto, uploadCropPhoto } from "@/services/cropPhotoService";
import CropPhotoField, { type PhotoChange } from "@/components/crops/CropPhotoField";
import type { Crop, CropFormData } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

const cropSchema = z.object({
  name: z.string().min(1, "Name is required"),
  location: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  area: z.coerce.number().positive("Area must be a positive number").optional().or(z.literal("")),
  amount: z.coerce.number().int("Amount must be an integer").positive().optional().or(z.literal("")),
  started_date: z.string().optional().nullable(),
});

const defaultValues: CropFormData = {
  name: "",
  location: "",
  latitude: null,
  longitude: null,
  area: null,
  amount: null,
  started_date: null,
};

interface CropFormDialogProps {
  isOpen: boolean;
  /** The crop to edit, or null to add a new one. */
  crop: Crop | null;
  onClose: () => void;
  /** Called after a create, update or delete succeeded. */
  onSaved: (deleted?: boolean) => void;
  onError: (message: string) => void;
}

/** Add / edit / delete a crop, including picking its spot on the map. */
const CropFormDialog = ({ isOpen, crop, onClose, onSaved, onError }: CropFormDialogProps) => {
  const { t, language } = useLanguage();
  const [selectedMapLocation, setSelectedMapLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CropFormData>({
    // @ts-expect-error - zod coerce types differ from the form data type
    resolver: zodResolver(cropSchema),
    defaultValues,
  });

  // Load the crop into the form each time the dialog opens
  useEffect(() => {
    if (!isOpen) return;
    setPhoto({ kind: "keep" });
    if (crop) {
      reset({
        name: crop.name,
        location: crop.location || "",
        latitude: crop.latitude ?? null,
        longitude: crop.longitude ?? null,
        area: crop.area ? Number(convertFromSqm(crop.area, language).toFixed(2)) : null,
        amount: crop.amount ?? null,
        started_date: crop.started_date ? crop.started_date.split("T")[0] : "",
      });
      setSelectedMapLocation(
        crop.latitude && crop.longitude ? { lat: crop.latitude, lng: crop.longitude } : null
      );
    } else {
      reset(defaultValues);
      setSelectedMapLocation(null);
    }
  }, [isOpen, crop, language, reset]);

  const handleMapClick = (lat: number, lng: number) => {
    setValue("latitude", lat);
    setValue("longitude", lng);
    setSelectedMapLocation({ lat, lng });
  };

  const save = async (data: CropFormData) => {
    const cleaned = {
      ...data,
      area: data.area ? convertToSqm(Number(data.area), language) : null,
      amount: data.amount || null,
      started_date: data.started_date || null,
    };
    try {
      const saved = crop ? await updateCrop(crop.id, cleaned) : await createCrop(cleaned);
      const target = { id: saved?.id ?? crop?.id, image_url: crop?.image_url ?? null };
      if (target.id && photo.kind === "set") await uploadCropPhoto(target, photo.file);
      else if (target.id && photo.kind === "remove") await removeCropPhoto(target);
      onSaved();
    } catch (err) {
      if (err instanceof CropPhotoError) onError(t(`cropPhoto.${err.code}`));
      else onError(err instanceof Error ? err.message : String(err));
    }
  };

  const remove = async () => {
    if (!crop || !window.confirm(t("confirmDeleteCrop"))) return;
    try {
      await deleteCrop(crop.id);
      onSaved(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <EditModal
      isOpen={isOpen}
      onClose={onClose}
      onSave={handleSubmit((data) => save(data as unknown as CropFormData))}
      onDelete={remove}
      showDelete={!!crop}
      title={crop ? t("editCrop") : t("addCrop")}
    >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t("cropPhoto.label")}</Label>
            <CropPhotoField
              currentUrl={crop?.image_url}
              fallbackUrl={crop?.crop_type?.image}
              value={photo}
              onChange={setPhoto}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t("cropName")} *</Label>
              <Input
                id="name"
                placeholder={t("cropNamePlaceholder")}
                {...register("name")}
              />
              {errors.name && (
                <p className="text-sm text-destructive">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">{t("cropLocation")}</Label>
              <Input
                id="location"
                placeholder={t("cropLocationPlaceholder")}
                {...register("location")}
              />
            </div>
          </div>

          {/* Map for location selection */}
          <div className="space-y-2">
            <Label>{t("geographicLocation")}</Label>
            <CropMap
              crops={[]}
              height={250}
              onMapClick={handleMapClick}
              selectedLocation={selectedMapLocation}
              showClickInstruction={true}
              isModal={true}
            />
            {selectedMapLocation && (
              <div className="text-sm text-muted-foreground mt-2">
                {t("selectedLocation")}: {selectedMapLocation.lat.toFixed(6)},{" "}
                {selectedMapLocation.lng.toFixed(6)}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="area">{t("cropArea")}</Label>
              <Input
                id="area"
                type="number"
                step="0.01"
                placeholder={language === 'th' ? "0.63" : "0.1"}
                {...register("area")}
              />
              {/* {watchedArea && !isNaN(Number(watchedArea)) && Number(watchedArea) > 0 && (
                <p className="text-xs text-muted-foreground">
                  {Number(watchedArea).toFixed(2)} {language === 'th' ? 'ไร่' : 'hectares'}
                </p>
              )} */}
              {errors.area && (
                <p className="text-sm text-destructive">
                  {errors.area.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">{t("cropAmount")}</Label>
              <Input
                id="amount"
                type="number"
                placeholder={t("cropAmountPlaceholder")}
                {...register("amount")}
              />
              {errors.amount && (
                <p className="text-sm text-destructive">
                  {errors.amount.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="started_date">{t("plantedDate")}</Label>
              <Input
                id="started_date"
                type="date"
                {...register("started_date")}
              />
            </div>
          </div>
        </div>
    </EditModal>
  );
};

export default CropFormDialog;
