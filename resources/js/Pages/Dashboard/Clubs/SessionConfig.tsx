import { FormEvent, useState } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { ChevronLeft, Loader2 } from "lucide-react";
import Banner from "@/Components/shared/Banner";
import DigitsInput from "@/Components/shared/DigitsInput";
import Field from "@/Components/shared/Field";
import PageHeader from "@/Components/shared/PageHeader";
import SectionCard from "@/Components/shared/SectionCard";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";
import { useFlashToast } from "@/lib/useFlashToast";

interface CategoryConfig {
    category_id: number;
    category_name: string;
    category_gender: string | null;
    sessions_per_month: number;
    capacity: number | null;
    has_groups: boolean;
    has_config: boolean;
}

type SessionConfigProps = PageProps<{
    club: { id: number; name: string; location: string };
    categoryConfigs: CategoryConfig[];
}>;

function sessionsError(value: string): string | null {
    if (value === "") {
        return "الرجاء إدخال رقم صحيح";
    }
    if (Number(value) < 1) {
        return "الحد الأدنى هو 1";
    }
    return Number(value) > 31 ? "الحد الأقصى هو 31" : null;
}

const capacityError = (value: string): string | null =>
    value !== "" && Number(value) < 1 ? "الحد الأدنى هو 1" : null;

export default function SessionConfig({ auth, club, categoryConfigs }: SessionConfigProps) {
    useFlashToast();
    const { data, setData, put, processing } = useForm({
        configs: categoryConfigs.map((config) => ({
            category_id: config.category_id,
            sessions_per_month: config.sessions_per_month,
            capacity: config.capacity,
        })),
    });
    const [typed, setTyped] = useState(() =>
        categoryConfigs.map((config) => ({
            sessions: String(config.sessions_per_month),
            capacity: config.capacity === null ? "" : String(config.capacity),
        }))
    );

    const hasErrors = typed.some((row) => sessionsError(row.sessions) || capacityError(row.capacity));

    const updateSessions = (index: number, value: string) => {
        setTyped((rows) => rows.map((row, i) => (i === index ? { ...row, sessions: value } : row)));
        if (!sessionsError(value)) {
            setData(
                "configs",
                data.configs.map((row, i) => (i === index ? { ...row, sessions_per_month: Number(value) } : row))
            );
        }
    };

    const updateCapacity = (index: number, value: string) => {
        setTyped((rows) => rows.map((row, i) => (i === index ? { ...row, capacity: value } : row)));
        if (!capacityError(value)) {
            setData(
                "configs",
                data.configs.map((row, i) =>
                    i === index ? { ...row, capacity: value === "" ? null : Number(value) } : row
                )
            );
        }
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!hasErrors) {
            put(route("clubs.sessions-config.update", club.id));
        }
    };

    return (
        <DashboardLayout user={auth.user}>
            <Head title={`إعدادات الفئات - ${club.name}`} />
            <PageHeader
                title={`إعدادات الفئات · ${club.name}`}
                description="عدد الحصص الشهرية والسعة الاستيعابية لكل فئة"
                breadcrumbs={[{ label: "النوادي", href: route("clubs.index") }]}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href={route("clubs.index")}>إلغاء</Link>
                        </Button>
                        <Button type="submit" form="config-form" disabled={processing || hasErrors}>
                            {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                            حفظ الإعدادات
                        </Button>
                    </>
                }
            />

            <Banner title="عدد الحصص الشهرية يحدّد رصيد كل شهر مدفوع">
                عند الدفع يُضاف هذا العدد إلى رصيد الطالب عن كل شهر. اترك السعة فارغة إن لم تكن محددة.
            </Banner>

            <form id="config-form" onSubmit={submit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {categoryConfigs.map((config, index) => {
                    const sessionsId = `sessions-${config.category_id}`;
                    const capacityId = `capacity-${config.category_id}`;
                    const row = typed[index];

                    return (
                        <SectionCard
                            key={config.category_id}
                            title={config.category_name}
                            action={
                                config.category_gender && (
                                    <Badge variant="secondary">
                                        {config.category_gender === "male" ? "ذكور" : "إناث"}
                                    </Badge>
                                )
                            }
                        >
                            <div className="grid grid-cols-2 items-start gap-4">
                                <Field
                                    label="الحصص الشهرية"
                                    htmlFor={sessionsId}
                                    hint="حصة في الشهر"
                                    error={sessionsError(row.sessions)}
                                >
                                    <DigitsInput
                                        id={sessionsId}
                                        value={row.sessions}
                                        onValueChange={(value) => updateSessions(index, value)}
                                        aria-invalid={!!sessionsError(row.sessions)}
                                    />
                                </Field>
                                {config.has_groups ? (
                                    <div className="flex flex-col gap-2">
                                        <span className="text-body-sm font-medium leading-5">السعة</span>
                                        <Link
                                            href={route("groups.manage", {
                                                club: club.id,
                                                category: config.category_id,
                                            })}
                                            className="flex min-h-11 items-center justify-between gap-2 rounded-lg bg-subtle px-3 text-body-sm font-medium hover:bg-subtle-strong"
                                        >
                                            تُدار في الأفواج
                                            <ChevronLeft className="h-4 w-4 shrink-0" />
                                        </Link>
                                    </div>
                                ) : (
                                    <Field
                                        label="السعة"
                                        htmlFor={capacityId}
                                        hint="طالب"
                                        error={capacityError(row.capacity)}
                                    >
                                        <DigitsInput
                                            id={capacityId}
                                            value={row.capacity}
                                            onValueChange={(value) => updateCapacity(index, value)}
                                            placeholder="غير محددة"
                                            aria-invalid={!!capacityError(row.capacity)}
                                        />
                                    </Field>
                                )}
                            </div>
                        </SectionCard>
                    );
                })}
            </form>
        </DashboardLayout>
    );
}
