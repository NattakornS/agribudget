import { useCropFilter } from "@/contexts/CropFilterContext";
import { Link } from "react-router-dom";
import InvitationsPanel from "@/components/InvitationsPanel";
import PageNavHeader from "@/components/PageNavHeader";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import ProfilePictureUpload from "@/components/ProfilePictureUpload";
import AuthProviderManager from "@/components/AuthProviderManager";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/lib/supabaseClient";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ChevronRight,
  Sprout,
  Calendar,
  CheckCircle,
  Edit,
  LogOut,
  Mail,
  Save,
  Settings,
  Shield,
  User,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

interface UserProfile {
  id: string;
  email: string;
  created_at: string;
  updated_at?: string;
  user_metadata: {
    full_name?: string;
    avatar_url?: string;
    phone?: string;
    farm_name?: string;
    location?: string;
  };
}

const profileSchema = z.object({
  full_name: z.string().optional(),
  phone: z.string().optional(),
  farm_name: z.string().optional(),
  location: z.string().optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

const ProfilePage = () => {
  const { user, signOut } = useAuth();
  const { t } = useLanguage();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const { crops } = useCropFilter();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    if (user) {
      // Set profile from user object
      const userProfile: UserProfile = {
        id: user.id,
        email: user.email || "",
        created_at: user.created_at || new Date().toISOString(),
        updated_at: user.updated_at,
        user_metadata: user.user_metadata || {},
      };

      setProfile(userProfile);

      // Set form values
      reset({
        full_name: user.user_metadata?.full_name || "",
        phone: user.user_metadata?.phone || "",
        farm_name: user.user_metadata?.farm_name || "",
        location: user.user_metadata?.location || "",
      });


      setLoading(false);
    }
  }, [user, reset]);

  const handleSaveProfile = async (data: ProfileFormData) => {
    if (!user) return;

    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      // Update user metadata in Supabase Auth
      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          full_name: data.full_name,
          phone: data.phone,
          farm_name: data.farm_name,
          location: data.location,
        },
      });

      if (updateError) {
        throw updateError;
      }

      // Update local profile state
      if (profile) {
        setProfile({
          ...profile,
          user_metadata: {
            ...profile.user_metadata,
            ...data,
          },
        });
      }

      setSuccess(t("profileUpdatedSuccessfully"));
      setIsEditing(false);

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpdate = (avatarUrl: string) => {
    if (profile) {
      setProfile({
        ...profile,
        user_metadata: {
          ...profile.user_metadata,
          avatar_url: avatarUrl,
        },
      });
    }
  };

  const handleCancelEdit = () => {
    if (profile) {
      reset({
        full_name: profile.user_metadata?.full_name || "",
        phone: profile.user_metadata?.phone || "",
        farm_name: profile.user_metadata?.farm_name || "",
        location: profile.user_metadata?.location || "",
      });
    }
    setIsEditing(false);
    setError(null);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-20 w-20 rounded-full" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-32" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{t("unableToLoadProfile")}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Page Header */}
      <PageNavHeader
        title={t("profile")}
        description={t("manageAccount")}
      />

      {/* Quick Actions */}
      {/* Quick Actions (mobile): three equal tiles that always fit the screen width */}
      <div className="grid grid-cols-3 gap-2 md:hidden [&>*]:glass [&>*]:h-11 [&>*]:w-full [&>*]:min-w-0 [&>*]:gap-1.5 [&>*]:rounded-2xl [&>*]:!px-2 [&>*]:text-sm">
        <LanguageSwitcher />
        <ThemeToggle />
        <Button variant="outline" onClick={signOut} className="text-destructive hover:text-destructive">
          <LogOut className="h-4 w-4 shrink-0" />
          <span className="truncate">{t("logout")}</span>
        </Button>
      </div>

      {/* Success Alert */}
      {success && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            {success}
          </AlertDescription>
        </Alert>
      )}

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Account Information Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              {t("accountInformation")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Profile Picture Upload */}
            <ProfilePictureUpload
              currentAvatarUrl={profile.user_metadata?.avatar_url}
              userId={profile.id}
              onAvatarUpdate={handleAvatarUpdate}
              fullName={profile.user_metadata?.full_name}
            />

            {/* User Info */}
            <div className="text-center">
              <h3 className="font-medium text-lg">
                {profile.user_metadata?.full_name || t("noNameSet")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {profile.user_metadata?.farm_name || t("farmNameNotSet")}
              </p>
            </div>

            {/* Email */}
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t("email")}</p>
                <p className="truncate text-sm text-muted-foreground" title={profile.email}>{profile.email}</p>
              </div>
              <Badge variant="secondary" className="shrink-0">{t("verified")}</Badge>
            </div>

            {/* Account Details */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("memberSince")}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(profile.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Shield className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("accountStatus")}</p>
                  <p className="text-sm text-muted-foreground">{t("active")}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Profile Settings Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                {t("profileDetails")}
              </CardTitle>
              {!isEditing ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  {t("edit")}
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCancelEdit}
                    disabled={saving}
                  >
                    <X className="h-4 w-4 mr-2" />
                    {t("cancel")}
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSubmit(handleSaveProfile)}
                    disabled={saving}
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {saving ? t("saving") : t("save")}
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(handleSaveProfile)}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="full_name">{t("fullName")}</Label>
                <Input
                  id="full_name"
                  placeholder={t("enterYourFullName")}
                  disabled={!isEditing}
                  {...register("full_name")}
                />
                {errors.full_name && (
                  <p className="text-sm text-destructive">
                    {errors.full_name.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="farm_name">{t("farmName")}</Label>
                <Input
                  id="farm_name"
                  placeholder={t("enterYourFarmName")}
                  disabled={!isEditing}
                  {...register("farm_name")}
                />
                {errors.farm_name && (
                  <p className="text-sm text-destructive">
                    {errors.farm_name.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">{t("phoneNumber")}</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder={t("enterYourPhoneNumber")}
                  disabled={!isEditing}
                  {...register("phone")}
                />
                {errors.phone && (
                  <p className="text-sm text-destructive">
                    {errors.phone.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="location">{t("location")}</Label>
                <Input
                  id="location"
                  placeholder={t("enterYourLocation")}
                  disabled={!isEditing}
                  {...register("location")}
                />
                {errors.location && (
                  <p className="text-sm text-destructive">
                    {errors.location.message}
                  </p>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Pending Invitations */}
      <InvitationsPanel />

      {/* Crop settings now live on their own page */}
      <Link
        to="/crops"
        className="glass flex items-center gap-4 rounded-3xl border p-4 text-foreground transition-colors hover:bg-foreground/5"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-success/15 text-success">
          <Sprout className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t("cropsPage.manage")}</span>
          <span className="block text-sm font-normal text-muted-foreground">
            {crops.length} {t("cropsPage.fields")} · {t("cropsPage.manageHint")}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </Link>

      {/* Authentication Provider Management */}
      <div className="hidden">

      <AuthProviderManager  />
      </div>

      {/* Additional Stats Card */}
      <Card>
        <CardHeader>
          <CardTitle>{t("accountOverview")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="truncate text-xl font-bold sm:text-2xl text-green-600">{t("active")}</p>
              <p className="text-sm text-green-700">{t("accountStatus")}</p>
            </div>

            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="truncate text-xl font-bold sm:text-2xl text-blue-600">
                {new Date().getFullYear() -
                  new Date(profile.created_at).getFullYear() || "< 1"}
              </p>
              <p className="text-sm text-blue-700">{t("yearsWithUs")}</p>
            </div>

            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <p className="truncate text-xl font-bold sm:text-2xl text-purple-600">
                {t("farmer")}
              </p>
              <p className="text-sm text-purple-700">{t("accountType")}</p>
            </div>

            <div className="text-center p-4 bg-orange-50 rounded-lg">
              <p className="truncate text-xl font-bold sm:text-2xl text-orange-600">
                {t("premium")}
              </p>
              <p className="text-sm text-orange-700">{t("plan")}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProfilePage;
