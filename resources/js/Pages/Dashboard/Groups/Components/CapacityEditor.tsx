import { FormEvent, useState } from "react";
import { router } from "@inertiajs/react";
import { Check, Loader2, Pencil, X } from "lucide-react";
import DigitsInput from "@/Components/shared/DigitsInput";
import { Button } from "@/Components/ui/button";
import type { Group } from "./types";

/** The group's capacity, edited in place. An empty value means no limit. */
export default function CapacityEditor({ group }: { group: Group }) {
    const [draft, setDraft] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const save = (event: FormEvent) => {
        event.preventDefault();
        if (draft === null || (draft !== "" && Number(draft) < 1)) {
            return;
        }
        router.put(
            route("groups.updateCapacity", group.id),
            { capacity: draft === "" ? null : Number(draft) },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => {
                    setSaving(false);
                    setDraft(null);
                },
            }
        );
    };

    if (draft === null) {
        return (
            <div className="flex items-center justify-between text-body-sm text-fg-muted">
                <span>
                    السعة الاستيعابية: <span className="text-foreground">{group.capacity ?? "غير محددة"}</span>
                </span>
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    onClick={() => setDraft(group.capacity?.toString() ?? "")}
                    aria-label={`تعديل سعة فوج ${group.name}`}
                    title="تعديل السعة"
                >
                    <Pencil className="h-4 w-4" />
                </Button>
            </div>
        );
    }

    return (
        <form onSubmit={save} className="flex items-center gap-1">
            <DigitsInput
                className="h-9"
                placeholder="غير محددة"
                aria-label={`سعة فوج ${group.name}`}
                value={draft}
                onValueChange={setDraft}
                autoFocus
                disabled={saving}
            />
            <Button type="submit" variant="ghost" size="icon" className="size-9" disabled={saving} aria-label="حفظ">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9"
                disabled={saving}
                onClick={() => setDraft(null)}
                aria-label="إلغاء"
            >
                <X className="h-4 w-4" />
            </Button>
        </form>
    );
}
