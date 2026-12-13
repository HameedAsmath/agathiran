"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { createLocationAction, toggleLocationAction } from "@/app/(site)/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useAdminAction } from "./use-sensitive-action";

type District = { id: number; name_en: string; name_ta: string };
type Loc = { id: number; district_id: number; name_en: string; name_ta: string; is_active: boolean };

export function LocationManager({ districts, locations, locale }: { districts: District[]; locations: Loc[]; locale: string }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [districtId, setDistrictId] = React.useState(String(districts.find((d) => d.name_en === "Madurai")?.id ?? districts[0]?.id ?? ""));
  const [nameEn, setNameEn] = React.useState("");
  const [nameTa, setNameTa] = React.useState("");
  const L = (o: { name_en: string; name_ta: string }) => (locale === "ta" ? o.name_ta : o.name_en);
  const inDistrict = locations.filter((l) => l.district_id === Number(districtId));

  return (
    <div className="space-y-5">
      <div className="max-w-sm">
        <label htmlFor="loc-district" className="font-semibold">
          {t("chooseDistrict")}
        </label>
        <NativeSelect id="loc-district" value={districtId} onChange={(e) => setDistrictId(e.target.value)}>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {L(d)} ({locations.filter((l) => l.district_id === d.id).length})
            </option>
          ))}
        </NativeSelect>
      </div>

      <form
        className="grid gap-2 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await run(() => createLocationAction({ districtId: Number(districtId), nameEn, nameTa }), t("locationAdded"));
          if (res?.ok) {
            setNameEn("");
            setNameTa("");
            router.refresh();
          }
        }}
      >
        <div>
          <label htmlFor="loc-en" className="text-sm font-semibold">
            {t("nameEnglish")}
          </label>
          <Input id="loc-en" value={nameEn} maxLength={80} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label htmlFor="loc-ta" className="text-sm font-semibold">
            {t("nameTamil")}
          </label>
          <Input id="loc-ta" lang="ta" value={nameTa} maxLength={80} onChange={(e) => setNameTa(e.target.value)} />
        </div>
        <Button type="submit" className="self-end" disabled={nameEn.trim().length < 2 || !nameTa.trim()} loading={pending}>
          <Plus aria-hidden="true" /> {t("addTown")}
        </Button>
      </form>

      {inDistrict.length === 0 ? (
        <p className="text-muted-foreground">{t("noTowns")}</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {inDistrict.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex-1">
                <span className="font-medium">{l.name_en}</span> <span lang="ta" className="text-muted-foreground">· {l.name_ta}</span>
              </span>
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="size-5 accent-[var(--primary)]"
                  checked={l.is_active}
                  onChange={async (e) => {
                    const res = await run(() => toggleLocationAction(l.id, e.target.checked));
                    if (res?.ok) router.refresh();
                  }}
                />
                {t("active")}
              </label>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </div>
  );
}
