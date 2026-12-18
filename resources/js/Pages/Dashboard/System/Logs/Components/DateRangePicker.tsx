import { format, parseISO } from "date-fns";
import DatePicker from "@/Components/shared/DatePicker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";

export type DatePreset = "all" | "today" | "last_7" | "last_30" | "custom";

export const DATE_PRESETS: Record<DatePreset, string> = {
    all: "كل الوقت",
    today: "اليوم",
    last_7: "آخر 7 أيام",
    last_30: "آخر 30 يومًا",
    custom: "مخصص",
};

interface Props {
    id?: string;
    preset: DatePreset;
    from: string | null;
    to: string | null;
    onChange: (next: { preset: DatePreset; from: string | null; to: string | null }) => void;
}

const stored = (date: Date | undefined) => (date ? format(date, "yyyy-MM-dd") : null);

export default function DateRangePicker({ id, preset, from, to, onChange }: Props) {
    const changePreset = (value: string) => {
        const next = value as DatePreset;
        onChange(next === "custom" ? { preset: next, from, to } : { preset: next, from: null, to: null });
    };

    return (
        <div className="flex flex-col gap-2">
            <Select value={preset} onValueChange={changePreset}>
                <SelectTrigger id={id}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {Object.entries(DATE_PRESETS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                            {label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {preset === "custom" && (
                <>
                    <DatePicker
                        placeholder="من تاريخ"
                        value={from ? parseISO(from) : undefined}
                        onValueChange={(date) => onChange({ preset: "custom", from: stored(date), to })}
                    />
                    <DatePicker
                        placeholder="إلى تاريخ"
                        value={to ? parseISO(to) : undefined}
                        onValueChange={(date) => onChange({ preset: "custom", from, to: stored(date) })}
                    />
                </>
            )}
        </div>
    );
}
