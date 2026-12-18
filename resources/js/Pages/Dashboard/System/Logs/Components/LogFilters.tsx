import { useEffect, useState } from "react";
import Field from "@/Components/shared/Field";
import { Button } from "@/Components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/Components/ui/sheet";
import DateRangePicker, { DatePreset } from "./DateRangePicker";

export interface AdvancedFilters {
    causer_id: number | null;
    event: string | null;
    date_preset: DatePreset;
    date_from: string | null;
    date_to: string | null;
}

export interface CauserOption {
    id: number;
    name: string;
    last_name?: string | null;
}

export const EVENTS: Record<string, string> = {
    created: "إنشاء",
    updated: "تحديث",
    deleted: "حذف",
    archived: "أرشفة",
    restored: "استعادة",
    force_deleted: "حذف نهائي",
    merged_and_force_deleted: "دمج وحذف",
};

export const causerName = (causer: CauserOption) => [causer.name, causer.last_name].filter(Boolean).join(" ");

const EMPTY: AdvancedFilters = {
    causer_id: null,
    event: null,
    date_preset: "all",
    date_from: null,
    date_to: null,
};

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    filters: AdvancedFilters;
    causerOptions: CauserOption[];
    onApply: (filters: AdvancedFilters) => void;
}

export default function LogFilters({ open, onOpenChange, filters, causerOptions, onApply }: Props) {
    const [draft, setDraft] = useState(filters);

    useEffect(() => {
        if (open) {
            setDraft(filters);
        }
    }, [open, filters]);

    const apply = (next: AdvancedFilters) => {
        setDraft(next);
        onApply(next);
        onOpenChange(false);
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="left" className="flex flex-col gap-6">
                <SheetHeader>
                    <SheetTitle>تصفية متقدمة</SheetTitle>
                    <SheetDescription>حسب المستخدم أو نوع الحدث أو الفترة.</SheetDescription>
                </SheetHeader>

                <div className="flex flex-col gap-5">
                    <Field label="المستخدم" htmlFor="causer">
                        <Select
                            value={draft.causer_id ? String(draft.causer_id) : "all"}
                            onValueChange={(value) =>
                                setDraft({ ...draft, causer_id: value === "all" ? null : Number(value) })
                            }
                        >
                            <SelectTrigger id="causer">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">جميع المستخدمين</SelectItem>
                                {causerOptions.map((causer) => (
                                    <SelectItem key={causer.id} value={String(causer.id)}>
                                        {causerName(causer)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field label="نوع الحدث" htmlFor="event">
                        <Select
                            value={draft.event || "all"}
                            onValueChange={(value) => setDraft({ ...draft, event: value === "all" ? null : value })}
                        >
                            <SelectTrigger id="event">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">جميع الأحداث</SelectItem>
                                {Object.entries(EVENTS).map(([value, label]) => (
                                    <SelectItem key={value} value={value}>
                                        {label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field label="الفترة الزمنية" htmlFor="period">
                        <DateRangePicker
                            id="period"
                            preset={draft.date_preset}
                            from={draft.date_from}
                            to={draft.date_to}
                            onChange={({ preset, from, to }) =>
                                setDraft({ ...draft, date_preset: preset, date_from: from, date_to: to })
                            }
                        />
                    </Field>
                </div>

                <SheetFooter className="mt-auto flex-row gap-2">
                    <Button onClick={() => apply(draft)} className="flex-1">
                        تطبيق
                    </Button>
                    <Button variant="outline" onClick={() => apply(EMPTY)} className="flex-1">
                        مسح المرشّحات
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
