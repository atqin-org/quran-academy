import { useState } from "react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import DatePicker from "@/Components/shared/DatePicker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Category, Club, Group, StatisticsFilters as TStatisticsFilters } from "@/types";

interface StatisticsFiltersProps {
    filters: TStatisticsFilters;
    clubs: Club[];
    categories: Category[];
    groups: Group[];
    onFilterChange: (filters: TStatisticsFilters) => void;
    isLoading: boolean;
}

export const RANGES = [
    { value: "all", label: "كل الوقت" },
    { value: "week", label: "آخر أسبوع" },
    { value: "month", label: "آخر شهر" },
    { value: "3months", label: "آخر 3 أشهر" },
    { value: "6months", label: "آخر 6 أشهر" },
    { value: "year", label: "آخر سنة" },
    { value: "custom", label: "فترة محددة" },
];

const isoDay = (date: Date) => format(date, "yyyy-MM-dd");

export default function StatisticsFilters({
    filters,
    clubs,
    categories,
    groups,
    onFilterChange,
    isLoading,
}: StatisticsFiltersProps) {
    const [start, setStart] = useState(filters.start_date ? new Date(filters.start_date) : undefined);
    const [end, setEnd] = useState(filters.end_date ? new Date(filters.end_date) : undefined);

    const changeRange = (range: string) =>
        onFilterChange(
            range === "custom" ? { ...filters, range } : { ...filters, range, start_date: null, end_date: null }
        );

    /** The figures are asked for once both days are known. */
    const changeDates = (from: Date | undefined, to: Date | undefined) => {
        setStart(from);
        setEnd(to);
        if (from && to) {
            onFilterChange({ ...filters, range: "custom", start_date: isoDay(from), end_date: isoDay(to) });
        }
    };

    return (
        <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
            <FilterSelect
                label="الفترة الزمنية"
                value={filters.range}
                onValueChange={changeRange}
                options={RANGES}
            />
            <FilterSelect
                label="النادي"
                value={filters.club_id ? String(filters.club_id) : "all"}
                onValueChange={(value) => onFilterChange({ ...filters, club_id: toId(value), group_id: null })}
                options={[
                    { value: "all", label: "جميع النوادي" },
                    ...clubs.map((club) => ({ value: String(club.id), label: club.name })),
                ]}
            />
            <FilterSelect
                label="الفئة"
                value={filters.category_id ? String(filters.category_id) : "all"}
                onValueChange={(value) => onFilterChange({ ...filters, category_id: toId(value), group_id: null })}
                options={[
                    { value: "all", label: "جميع الفئات" },
                    ...categories.map((category) => ({ value: String(category.id), label: category.display_name })),
                ]}
            />
            {groups.length > 0 && (
                <FilterSelect
                    label="الفوج"
                    value={filters.group_id ? String(filters.group_id) : "all"}
                    onValueChange={(value) => onFilterChange({ ...filters, group_id: toId(value) })}
                    options={[
                        { value: "all", label: "جميع الأفواج" },
                        ...groups.map((group) => ({ value: String(group.id), label: `فوج ${group.name}` })),
                    ]}
                />
            )}
            {filters.range === "custom" && (
                <>
                    <DatePicker
                        className="col-span-2 sm:w-52"
                        placeholder="من تاريخ"
                        value={start}
                        onValueChange={(date) => changeDates(date, end)}
                    />
                    <DatePicker
                        className="col-span-2 sm:w-52"
                        placeholder="إلى تاريخ"
                        value={end}
                        onValueChange={(date) => changeDates(start, date)}
                    />
                </>
            )}
            {isLoading && <Loader2 className="h-4 w-4 animate-spin text-fg-muted" aria-label="جارٍ التحميل" />}
        </div>
    );
}

const toId = (value: string) => (value === "all" ? null : Number(value));

interface FilterSelectProps {
    label: string;
    value: string;
    onValueChange: (value: string) => void;
    options: { value: string; label: string }[];
}

function FilterSelect({ label, value, onValueChange, options }: FilterSelectProps) {
    return (
        <Select value={value} onValueChange={onValueChange}>
            <SelectTrigger className="sm:w-48" aria-label={label}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
