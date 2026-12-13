import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { LocationManager } from "@/components/admin/location-manager";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.nav");
  return { title: t("locations"), robots: { index: false } };
}

export default async function LocationsPage() {
  const user = await requireStaff("/admin/locations");
  if (!can(user, "locations.manage")) redirect("/admin");
  const [t, locale] = await Promise.all([getTranslations("admin"), getLocale()]);
  const supabase = await createClient();
  const [{ data: districts }, { data: locations }] = await Promise.all([
    supabase.from("districts").select("id, name_en, name_ta").order("name_en"),
    supabase.from("supported_locations").select("id, district_id, name_en, name_ta, is_active").order("name_en"),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("nav.locations")}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{t("locationsLead")}</p>
      </div>
      <LocationManager districts={districts ?? []} locations={locations ?? []} locale={locale} />
    </div>
  );
}
