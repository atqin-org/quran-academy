import { FormEvent, useState } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { Loader2, MapPin, SlidersHorizontal, UsersRound } from "lucide-react";
import LocationMap from "@/Components/LocationMap";
import Field from "@/Components/shared/Field";
import PageHeader from "@/Components/shared/PageHeader";
import SectionCard from "@/Components/shared/SectionCard";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { TUser } from "@/types";

export interface Club {
    id: number;
    name: string;
    location: string;
    latitude: number | null;
    longitude: number | null;
    deleted_at: string | null;
}

const round = (value: number) => Math.round(value * 10_000_000) / 10_000_000;

export default function ClubForm({ user, club }: { user: TUser; club?: Club }) {
    const { data, setData, post, processing, errors } = useForm({
        name: club?.name ?? "",
        location: club?.location ?? "",
        latitude: club?.latitude ?? null,
        longitude: club?.longitude ?? null,
    });
    // What is typed, so "34." or "-" can be on screen before it is a number.
    const [typed, setTyped] = useState({
        latitude: club?.latitude?.toString() ?? "",
        longitude: club?.longitude?.toString() ?? "",
    });
    const [locating, setLocating] = useState(false);

    const setPoint = (latitude: number | null, longitude: number | null) => {
        setData((previous) => ({ ...previous, latitude, longitude }));
        setTyped({ latitude: latitude?.toString() ?? "", longitude: longitude?.toString() ?? "" });
    };

    const typeCoordinate = (key: "latitude" | "longitude", value: string) => {
        const clean = value.replace(",", ".").replace(/[^\d.-]/g, "");
        const number = parseFloat(clean);
        setTyped((previous) => ({ ...previous, [key]: clean }));
        if (clean === "" || Number.isFinite(number)) {
            setData(key, clean === "" ? null : number);
        }
    };

    const useDeviceLocation = () => {
        if (!navigator.geolocation) {
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                setPoint(round(coords.latitude), round(coords.longitude));
                setLocating(false);
            },
            () => setLocating(false),
            { enableHighAccuracy: true, timeout: 8000 }
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        post(club ? `/clubs/${club.id}` : "/clubs");
    };

    const title = club ? "تعديل النادي" : "إضافة نادي جديد";

    return (
        <DashboardLayout user={user}>
            <Head title={club ? `تعديل ${club.name}` : title} />
            <PageHeader
                title={title}
                description={club ? `بيانات نادي ${club.name}` : "أدخل بيانات النادي الجديد"}
                breadcrumbs={[{ label: "النوادي", href: route("clubs.index") }]}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href={route("clubs.index")}>إلغاء</Link>
                        </Button>
                        <Button type="submit" form="club-form" disabled={processing}>
                            {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                            {club ? "حفظ التغييرات" : "حفظ"}
                        </Button>
                    </>
                }
            />

            <form id="club-form" onSubmit={submit} className="grid items-start gap-6 lg:grid-cols-2">
                <div className="flex flex-col gap-6">
                    <SectionCard title="بيانات النادي">
                        <Field label="اسم النادي" htmlFor="name" error={errors.name}>
                            <Input
                                id="name"
                                value={data.name}
                                onChange={(event) => setData("name", event.target.value)}
                                placeholder="مثال: نادي الفردوس"
                                aria-invalid={!!errors.name}
                            />
                        </Field>
                        <Field label="الموقع" htmlFor="location" error={errors.location}>
                            <Input
                                id="location"
                                value={data.location}
                                onChange={(event) => setData("location", event.target.value)}
                                placeholder="مثال: حي المدني"
                                aria-invalid={!!errors.location}
                            />
                        </Field>
                        <Field
                            label="الإحداثيات (اختياري)"
                            htmlFor="latitude"
                            error={errors.latitude || errors.longitude}
                        >
                            <div className="grid grid-cols-2 gap-3">
                                <Input
                                    id="latitude"
                                    inputMode="decimal"
                                    dir="ltr"
                                    placeholder="خط العرض"
                                    aria-label="خط العرض"
                                    value={typed.latitude}
                                    onChange={(event) => typeCoordinate("latitude", event.target.value)}
                                />
                                <Input
                                    inputMode="decimal"
                                    dir="ltr"
                                    placeholder="خط الطول"
                                    aria-label="خط الطول"
                                    value={typed.longitude}
                                    onChange={(event) => typeCoordinate("longitude", event.target.value)}
                                />
                            </div>
                        </Field>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={useDeviceLocation}
                                disabled={locating}
                            >
                                {locating ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <MapPin className="h-4 w-4" />
                                )}
                                موقعي
                            </Button>
                            {(data.latitude !== null || data.longitude !== null) && (
                                <Button type="button" variant="ghost" size="sm" onClick={() => setPoint(null, null)}>
                                    مسح
                                </Button>
                            )}
                        </div>
                    </SectionCard>

                    {club && !club.deleted_at && (
                        <SectionCard title="في هذا النادي">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Button variant="outline" asChild>
                                    <Link href={route("clubs.sessions-config.edit", club.id)}>
                                        <SlidersHorizontal className="h-4 w-4" />
                                        إعدادات الفئات
                                    </Link>
                                </Button>
                                <Button variant="outline" asChild>
                                    <Link href={route("groups.clubGroups", { club: club.id })}>
                                        <UsersRound className="h-4 w-4" />
                                        إدارة الأفواج
                                    </Link>
                                </Button>
                            </div>
                        </SectionCard>
                    )}
                </div>

                <SectionCard
                    title="الموقع على الخريطة"
                    description="انقر على الخريطة لتحديد الموقع، أو اسحب المؤشر بعد وضعه."
                >
                    <LocationMap
                        latitude={data.latitude}
                        longitude={data.longitude}
                        onChange={setPoint}
                        className="h-[420px]"
                    />
                </SectionCard>
            </form>
        </DashboardLayout>
    );
}
