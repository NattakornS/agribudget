import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useLanguage } from "@/contexts/LanguageContext";
import { shrinkImage, storagePath } from "@/lib/image";
import { supabase } from "@/lib/supabaseClient";
import { Camera, Loader2, X } from "lucide-react";
import { useRef, useState } from "react";

const BUCKET = "avatars";

interface ProfilePictureUploadProps {
  currentAvatarUrl?: string;
  userId: string;
  onAvatarUpdate: (avatarUrl: string) => void;
  fullName?: string;
}

/** Tap the avatar to upload a new picture; the small × on its corner removes it. */
const ProfilePictureUpload = ({
  currentAvatarUrl,
  userId,
  onAvatarUpdate,
  fullName,
}: ProfilePictureUploadProps) => {
  const { t } = useLanguage();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** Best-effort delete of a previous upload in the user's own folder. */
  const removeOldFile = async (url?: string) => {
    const path = storagePath(BUCKET, url);
    if (path) await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError(t("pleaseSelectAnImageFile"));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError(t("cropPhoto.tooLarge"));
      return;
    }

    setUploading(true);
    setError(null);
    try {
      // Avatars are shown small: 512px WebP keeps them tiny
      const blob = await shrinkImage(file, 512);
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(filePath);

      const { error: updateError } = await supabase.auth.updateUser({
        data: { avatar_url: publicUrl },
      });
      if (updateError) throw updateError;

      await removeOldFile(currentAvatarUrl);
      onAvatarUpdate(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failedToUploadImage"));
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploading(true);
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        data: { avatar_url: null },
      });
      if (updateError) throw updateError;
      await removeOldFile(currentAvatarUrl);
      onAvatarUpdate("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("failedToRemoveAvatar"));
    } finally {
      setUploading(false);
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return t("U");
    return name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col items-center gap-2">
        <div className="relative">
          {/* The whole circle is the upload button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-label={t("changePhoto")}
            title={t("changePhoto")}
            className="group relative block rounded-full !p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Avatar className="h-24 w-24 ring-2 ring-border">
              <AvatarImage src={currentAvatarUrl || undefined} alt={t("profilePicture")} className="object-cover" />
              <AvatarFallback className="text-lg">{getInitials(fullName)}</AvatarFallback>
            </Avatar>
            <span
              className={
                "absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white transition-opacity " +
                (uploading ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")
              }
            >
              {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
            </span>
            {/* Always-visible hint for touch screens, where there is no hover */}
            {!uploading && (
              <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow">
                <Camera className="h-3.5 w-3.5" />
              </span>
            )}
          </button>

          {/* Remove: small × on the top-right corner */}
          {currentAvatarUrl && !uploading && (
            <button
              type="button"
              onClick={handleRemoveAvatar}
              aria-label={t("remove")}
              title={t("remove")}
              className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-destructive !p-0 text-white shadow hover:bg-destructive/90"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          {uploading ? t("uploading") : t("cropPhoto.hint")}
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default ProfilePictureUpload;
