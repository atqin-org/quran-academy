import { FormEvent } from "react";
import { Head, useForm } from "@inertiajs/react";
import { Link2, Loader2, Mail, Send, type LucideIcon } from "lucide-react";
import OptionCard from "@/Components/shared/OptionCard";
import PageHeader from "@/Components/shared/PageHeader";
import SectionCard from "@/Components/shared/SectionCard";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";
import { useFlashToast } from "@/lib/useFlashToast";

type Channel = "email" | "link" | "both";

const OPTIONS: { value: Channel; label: string; description: string; icon: LucideIcon }[] = [
    {
        value: "email",
        label: "البريد الإلكتروني فقط",
        description: "يُرسَل رابط الدعوة إلى البريد المسجَّل للموظف.",
        icon: Mail,
    },
    {
        value: "link",
        label: "رابط قابل للنسخ فقط",
        description: "يظهر لك الرابط بعد إنشاء الحساب لتشاركه بنفسك.",
        icon: Link2,
    },
    {
        value: "both",
        label: "البريد والرابط معًا",
        description: "يُرسَل البريد ويظهر لك الرابط أيضًا.",
        icon: Send,
    },
];

export default function PersonnelInviteSettings({ auth, deliveryChannel }: PageProps<{ deliveryChannel: Channel }>) {
    useFlashToast();
    const { data, setData, put, processing } = useForm<{ delivery_channel: Channel }>({
        delivery_channel: deliveryChannel,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        put(route("settings.personnel-invite.update"));
    };

    return (
        <DashboardLayout user={auth.user}>
            <Head title="دعوات الموظفين" />
            <PageHeader
                title="دعوات الموظفين"
                description="كيف يصل رابط تفعيل الحساب إلى الموظف الجديد. تنتهي صلاحية الرابط بعد 7 أيام."
            />
            <form onSubmit={submit} className="max-w-2xl">
                <SectionCard title="طريقة التوصيل" description="تنطبق على الموظفين الجدد منذ لحظة الحفظ.">
                    <div role="radiogroup" aria-label="طريقة التوصيل" className="flex flex-col gap-3">
                        {OPTIONS.map((option) => (
                            <OptionCard
                                key={option.value}
                                name="delivery_channel"
                                value={option.value}
                                checked={data.delivery_channel === option.value}
                                onSelect={() => setData("delivery_channel", option.value)}
                                icon={option.icon}
                                label={option.label}
                                description={option.description}
                            />
                        ))}
                    </div>
                    <Button type="submit" disabled={processing} className="w-fit">
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        حفظ
                    </Button>
                </SectionCard>
            </form>
        </DashboardLayout>
    );
}
