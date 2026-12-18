import { Loader2 } from "lucide-react";
import Banner from "@/Components/shared/Banner";
import { Button } from "@/Components/ui/button";

interface Props {
    saving: boolean;
    label: string;
    onCancel: () => void;
    errors: Record<string, string>;
}

/** Server messages and the two buttons, kept in view at the bottom of the dialog. */
export default function FormFooter({ saving, label, onCancel, errors }: Props) {
    const messages = [...new Set(Object.values(errors))].slice(0, 3);

    return (
        <div className="sticky bottom-0 flex flex-col gap-3 border-t bg-card px-6 py-4">
            {messages.length > 0 && (
                <Banner tone="danger" title="لم يُحفظ التسجيل">
                    {messages.map((message) => (
                        <p key={message}>{message}</p>
                    ))}
                </Banner>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="hidden text-body-xs text-fg-muted sm:inline">للإغلاق Esc · للتنقّل Tab</span>
                <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
                        إلغاء
                    </Button>
                    <Button type="submit" disabled={saving}>
                        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                        {label}
                    </Button>
                </div>
            </div>
        </div>
    );
}
