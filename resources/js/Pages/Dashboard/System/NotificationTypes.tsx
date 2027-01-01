import { FormEvent } from "react";
import { Head, useForm } from "@inertiajs/react";
import { Loader2 } from "lucide-react";
import PageHeader from "@/Components/shared/PageHeader";
import SectionCard from "@/Components/shared/SectionCard";
import { Button } from "@/Components/ui/button";
import { Switch } from "@/Components/ui/switch";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";
import { useFlashToast } from "@/lib/useFlashToast";

interface NotificationTypeRow {
    type: string;
    label: string;
    description: string;
    default_dismissable: boolean;
    dismissable: boolean;
}

export default function NotificationTypes({
    auth,
    types,
    pushDetail,
}: PageProps<{ types: NotificationTypeRow[]; pushDetail: boolean }>) {
    useFlashToast();
    const { data, setData, put, processing } = useForm({
        types: types.map(({ type, dismissable }) => ({ type, dismissable })),
        push_detail: pushDetail,
    });

    const toggle = (index: number, dismissable: boolean) =>
        setData(
            "types",
            data.types.map((row, i) => (i === index ? { ...row, dismissable } : row))
        );

    const submit = (event: FormEvent) => {
        event.preventDefault();
        put(route("admin.notificationTypes.update"));
    };

    return (
        <DashboardLayout user={auth.user}>
            <Head title="أنواع التنبيهات" />
            <PageHeader
                title="أنواع التنبيهات"
                description="اختر ما يمكن للمستخدم تجاهله. غير ذلك يبقى ظاهرًا حتى تُحلّ المشكلة."
                actions={
                    <Button type="submit" form="types-form" disabled={processing}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        حفظ
                    </Button>
                }
            />
            <form id="types-form" onSubmit={submit} className="flex max-w-3xl flex-col gap-6">
                <ul className="divide-y rounded-xl border">
                    {types.map((type, index) => {
                        const { dismissable } = data.types[index];
                        return (
                            <li key={type.type}>
                                <label
                                    htmlFor={type.type}
                                    className="flex cursor-pointer items-center justify-between gap-6 p-4 transition-colors hover:bg-canvas dark:hover:bg-subtle"
                                >
                                    <span>
                                        <span className="block text-sm font-semibold">{type.label}</span>
                                        <span className="block text-body-sm text-fg-muted">{type.description}</span>
                                        <span className="block text-body-xs text-fg-subtle">
                                            {dismissable
                                                ? "يمكن للمستخدم تحديده كمقروء أو إخفاؤه."
                                                : "لا يمكن تجاهله: يبقى ظاهرًا حتى تُحلّ المشكلة."}
                                        </span>
                                    </span>
                                    <Switch
                                        id={type.type}
                                        aria-label={`يمكن تجاهل ${type.label}`}
                                        checked={dismissable}
                                        onCheckedChange={(checked) => toggle(index, checked)}
                                    />
                                </label>
                            </li>
                        );
                    })}
                </ul>

                <SectionCard
                    title="إشعارات الهاتف"
                    description="تمرّ إشعارات التطبيق عبر خوادم خارجية قبل وصولها إلى الهاتف."
                >
                    <label htmlFor="push-detail" className="flex cursor-pointer items-center justify-between gap-6">
                        <span>
                            <span className="block text-sm font-semibold">إظهار التفاصيل في إشعارات الهاتف</span>
                            <span className="block text-body-sm text-fg-muted">
                                {data.push_detail
                                    ? "يظهر في الإشعار اسم الطالب ورصيده واسم البرنامج ووقته."
                                    : "يظهر في الإشعار نوع التنبيه واسم النادي فقط، والتفاصيل داخل التطبيق."}
                            </span>
                        </span>
                        <Switch
                            id="push-detail"
                            checked={data.push_detail}
                            onCheckedChange={(checked) => setData("push_detail", checked)}
                        />
                    </label>
                </SectionCard>
            </form>
        </DashboardLayout>
    );
}
