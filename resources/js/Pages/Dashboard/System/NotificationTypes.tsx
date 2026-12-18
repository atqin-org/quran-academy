import { FormEvent } from "react";
import { Head, useForm } from "@inertiajs/react";
import { Loader2 } from "lucide-react";
import PageHeader from "@/Components/shared/PageHeader";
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

export default function NotificationTypes({ auth, types }: PageProps<{ types: NotificationTypeRow[] }>) {
    useFlashToast();
    const { data, setData, put, processing } = useForm({
        types: types.map(({ type, dismissable }) => ({ type, dismissable })),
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
            <form id="types-form" onSubmit={submit}>
                <ul className="max-w-3xl divide-y rounded-xl border">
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
            </form>
        </DashboardLayout>
    );
}
