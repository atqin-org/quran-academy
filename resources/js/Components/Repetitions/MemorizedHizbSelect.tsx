import { useMemo } from "react";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { OptionText } from "./MemorizationForm";
import type { HizbOption } from "./types";

interface Props {
    value: number | null;
    onChange: (id: number | null) => void;
    ahzab: HizbOption[];
    lastHizbAscending: number | null;
    lastHizbDescending: number | null;
    disabled?: boolean;
}

/** Only the ahzab the student has memorized, grouped by the direction they were memorized in. */
export default function MemorizedHizbSelect({
    value,
    onChange,
    ahzab,
    lastHizbAscending,
    lastHizbDescending,
    disabled,
}: Props) {
    const groups = useMemo(() => {
        const ascending = ahzab
            .filter((hizb) => lastHizbAscending !== null && hizb.number <= lastHizbAscending)
            .sort((a, b) => a.number - b.number);
        const descending = ahzab
            .filter((hizb) => !ascending.includes(hizb))
            .filter((hizb) => lastHizbDescending !== null && hizb.number >= lastHizbDescending)
            .sort((a, b) => b.number - a.number);

        return [
            { label: "تصاعدي", items: ascending },
            { label: "تنازلي", items: descending },
        ].filter((group) => group.items.length > 0);
    }, [ahzab, lastHizbAscending, lastHizbDescending]);

    const selected = ahzab.find((hizb) => hizb.id === value);

    return (
        <Select
            value={value !== null ? String(value) : ""}
            onValueChange={(next) => onChange(next === "" ? null : Number(next))}
            disabled={disabled}
        >
            <SelectTrigger aria-label="الحزب">
                <SelectValue placeholder="اختر الحزب">{selected ? `الحزب ${selected.number}` : ""}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {groups.length === 0 && (
                    <SelectGroup>
                        <SelectLabel>لا توجد أحزاب محفوظة بعد</SelectLabel>
                    </SelectGroup>
                )}
                {groups.map((group) => (
                    <SelectGroup key={group.label}>
                        <SelectLabel>{group.label}</SelectLabel>
                        {group.items.map((hizb) => (
                            <SelectItem key={hizb.id} value={String(hizb.id)}>
                                <OptionText title={`الحزب ${hizb.number}`} start={hizb.start} />
                            </SelectItem>
                        ))}
                    </SelectGroup>
                ))}
            </SelectContent>
        </Select>
    );
}
