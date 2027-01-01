import { FormEvent } from "react";
import { useForm } from "@inertiajs/react";
import { Loader2 } from "lucide-react";
import SectionCard from "@/Components/shared/SectionCard";
import { Button } from "@/Components/ui/button";
import { Checkbox } from "@/Components/ui/checkbox";
import { NotificationPreferenceRow } from "@/types";

type Channel = "in_app" | "email" | "push";

export default function UpdateNotificationPreferencesForm({
    preferences,
}: {
    preferences: NotificationPreferenceRow[];
}) {
    const { data, setData, put, processing } = useForm({
        preferences: preferences.map(({ type, in_app, email, push }) => ({ type, in_app, email, push })),
    });

    const update = (index: number, channel: Channel, value: boolean) =>
        setData(
            "preferences",
            data.preferences.map((row, i) => {
                if (i !== index) {
                    return row;
                }
                // Email depends on the in-app alert.
                return channel === "in_app" && !value
                    ? { ...row, in_app: false, email: false }
                    : { ...row, [channel]: value };
            })
        );

    const submit = (event: FormEvent) => {
        event.preventDefault();
        put(route("profile.notifications.update"));
    };

    return (
        <SectionCard title="إعدادات التنبيهات" description="اختر كيف يصلك كل نوع من التنبيهات.">
            <form onSubmit={submit} className="flex flex-col gap-5">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b text-body-xs text-fg-muted">
                            <th scope="col" className="pb-3 text-start font-medium">
                                النوع
                            </th>
                            <th scope="col" className="w-16 pb-3 font-medium sm:w-24">
                                التطبيق
                            </th>
                            <th scope="col" className="w-16 pb-3 font-medium sm:w-24">
                                البريد
                            </th>
                            <th scope="col" className="w-16 pb-3 font-medium sm:w-24">
                                الجوال
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {preferences.map((preference, index) => {
                            const row = data.preferences[index];
                            return (
                                <tr key={preference.type}>
                                    <th scope="row" className="py-3 pe-3 text-start font-normal">
                                        <span className="block font-semibold">{preference.label}</span>
                                        <span className="block text-body-xs text-fg-muted">
                                            {preference.description}
                                        </span>
                                    </th>
                                    <td className="text-center">
                                        <Checkbox
                                            aria-label={`${preference.label}: داخل التطبيق`}
                                            checked={row.in_app}
                                            onCheckedChange={(checked) => update(index, "in_app", checked === true)}
                                        />
                                    </td>
                                    <td className="text-center">
                                        <Checkbox
                                            aria-label={`${preference.label}: البريد الإلكتروني`}
                                            checked={row.in_app && row.email}
                                            disabled={!row.in_app || !preference.allow_email}
                                            onCheckedChange={(checked) => update(index, "email", checked === true)}
                                        />
                                    </td>
                                    <td className="text-center">
                                        <Checkbox
                                            aria-label={`${preference.label}: إشعار على الجوال`}
                                            checked={preference.allow_push && row.push}
                                            disabled={!preference.allow_push}
                                            onCheckedChange={(checked) => update(index, "push", checked === true)}
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                <p className="text-body-xs text-fg-muted">
                    إشعارات الجوال تصل إلى تطبيق أثر على كل هاتف سجّلت الدخول فيه وسمحت له بالإشعارات.
                </p>
                <Button type="submit" disabled={processing} className="w-fit">
                    {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                    حفظ
                </Button>
            </form>
        </SectionCard>
    );
}
