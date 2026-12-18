import { useEffect, useRef, useState } from "react";
import { Head, InfiniteScroll, router } from "@inertiajs/react";
import { differenceInDays, format } from "date-fns";
import {
    CalendarCheck,
    ChevronDown,
    ClipboardCheck,
    Clock,
    GraduationCap,
    History,
    Layers,
    Loader2,
    SlidersHorizontal,
    User,
    Users,
    Wallet,
    X,
    type LucideIcon,
} from "lucide-react";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import SearchInput from "@/Components/shared/SearchInput";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { timeAgo } from "@/lib/notifications";
import { TUser } from "@/types";
import { DATE_PRESETS, DatePreset } from "./Components/DateRangePicker";
import JsonView from "./Components/JsonView";
import LogFilters, { causerName, CauserOption, EVENTS } from "./Components/LogFilters";

const TYPES = {
    user: { icon: User, label: "مستخدم", plural: "المستخدمون" },
    student: { icon: GraduationCap, label: "طالب", plural: "الطلاب" },
    guardian: { icon: Users, label: "ولي أمر", plural: "أولياء الأمور" },
    payment: { icon: Wallet, label: "دفعة", plural: "المدفوعات" },
    program: { icon: Layers, label: "برنامج", plural: "البرامج" },
    program_session: { icon: CalendarCheck, label: "حصة", plural: "الحصص" },
    attendance: { icon: ClipboardCheck, label: "حضور", plural: "الحضور" },
} satisfies Record<string, { icon: LucideIcon; label: string; plural: string }>;

/** Types that appear in the list but have no filter of their own. */
const OTHER_TYPES: Record<string, string> = {
    group: "فوج",
    club: "نادي",
    club_config: "إعدادات النادي",
    student_adjustment: "تعديل رصيد",
    repetition: "تكرار",
    backup: "نسخ احتياطي",
    default: "عام",
};

export type LogType = keyof typeof TYPES;

export interface TActivityLog {
    id: number;
    type: LogType;
    event?: string | null;
    subject_id?: number | null;
    subject_type?: string | null;
    description: string;
    causer: { id: number; name: string; email: string } | null;
    properties: Record<string, unknown> | null;
    created_at: string;
}

interface PageFilters {
    type: "all" | LogType;
    sort: "asc" | "desc";
    search: string;
    causer_id: number | null;
    event: string | null;
    date_preset: DatePreset;
    date_from: string | null;
    date_to: string | null;
}

interface Props {
    auth: { user: TUser };
    logs: { data: TActivityLog[] };
    filters: PageFilters;
    causerOptions: CauserOption[];
}

/** Properties short enough to show on the row itself. */
const INLINE_PROPERTIES: Record<string, string> = {
    program_name: "اسم البرنامج",
    sessions_count: "عدد الحصص",
    student_name: "اسم الطالب",
    session_date: "تاريخ الحصة",
};

const logTime = (date: string) =>
    differenceInDays(new Date(), new Date(date)) < 7 ? timeAgo(date) : format(new Date(date), "dd/MM/yyyy HH:mm");

export default function Index({ auth, logs, filters, causerOptions }: Props) {
    const [search, setSearch] = useState(filters.search ?? "");
    const [filtersOpen, setFiltersOpen] = useState(false);
    const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => setSearch(filters.search ?? ""), [filters.search]);

    const visit = (changes: Partial<PageFilters>) =>
        router.visit(route("admin.logs.index"), {
            data: { ...filters, ...changes },
            only: ["logs", "filters"],
            reset: ["logs"],
            preserveState: true,
        });

    const changeSearch = (value: string) => {
        setSearch(value);
        if (debounce.current) {
            clearTimeout(debounce.current);
        }
        debounce.current = setTimeout(() => visit({ search: value }), 300);
    };

    const causer = causerOptions.find((option) => option.id === filters.causer_id);
    const active: { label: string; clear: Partial<PageFilters> }[] = [];
    if (filters.search) {
        active.push({ label: `بحث: ${filters.search}`, clear: { search: "" } });
    }
    if (filters.causer_id) {
        active.push({ label: `المستخدم: ${causer ? causerName(causer) : "مستخدم"}`, clear: { causer_id: null } });
    }
    if (filters.event) {
        active.push({ label: `الحدث: ${EVENTS[filters.event] ?? filters.event}`, clear: { event: "" } });
    }
    if (filters.date_preset && filters.date_preset !== "all") {
        const period =
            filters.date_preset === "custom"
                ? `${filters.date_from ?? "?"} إلى ${filters.date_to ?? "?"}`
                : DATE_PRESETS[filters.date_preset];
        active.push({
            label: `الفترة: ${period}`,
            clear: { date_preset: "all", date_from: null, date_to: null },
        });
    }

    return (
        <DashboardLayout user={auth.user}>
            <Head title="السجلّات" />
            <PageHeader title="السجلّات" description="من فعل ماذا ومتى" />

            <div className="flex flex-wrap items-center gap-2">
                <SearchInput value={search} onValueChange={changeSearch} placeholder="ابحث في السجلّات" />
                <Select value={filters.type} onValueChange={(value) => visit({ type: value as PageFilters["type"] })}>
                    <SelectTrigger className="w-40" aria-label="نوع السجل">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">كل الأنواع</SelectItem>
                        {Object.entries(TYPES).map(([value, { plural }]) => (
                            <SelectItem key={value} value={value}>
                                {plural}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select value={filters.sort} onValueChange={(value) => visit({ sort: value as "asc" | "desc" })}>
                    <SelectTrigger className="w-36" aria-label="الترتيب">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="desc">الأحدث أولًا</SelectItem>
                        <SelectItem value="asc">الأقدم أولًا</SelectItem>
                    </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => setFiltersOpen(true)}>
                    <SlidersHorizontal className="h-4 w-4" />
                    تصفية متقدمة
                </Button>
            </div>

            {active.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    {active.map((chip) => (
                        <button
                            key={chip.label}
                            type="button"
                            onClick={() => visit(chip.clear)}
                            aria-label={`إزالة ${chip.label}`}
                            className="inline-flex h-9 items-center gap-2 rounded-full bg-subtle px-4 text-body-sm font-medium hover:bg-subtle-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            {chip.label}
                            <X className="h-3.5 w-3.5" aria-hidden />
                        </button>
                    ))}
                </div>
            )}

            <LogFilters
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                filters={{
                    causer_id: filters.causer_id,
                    event: filters.event,
                    date_preset: filters.date_preset,
                    date_from: filters.date_from,
                    date_to: filters.date_to,
                }}
                causerOptions={causerOptions}
                onApply={visit}
            />

            {logs.data.length === 0 ? (
                <EmptyState
                    icon={History}
                    title="لا توجد سجلّات"
                    description="غيّر البحث أو المرشّحات لعرض سجلّات أخرى."
                    className="rounded-xl border"
                />
            ) : (
                <InfiniteScroll
                    data="logs"
                    preserveUrl
                    loading={() => (
                        <div className="flex items-center justify-center gap-2 py-4 text-body-sm text-fg-muted">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            جارٍ التحميل...
                        </div>
                    )}
                >
                    <ul className="divide-y rounded-xl border">
                        {logs.data.map((log, index) => (
                            <LogRow key={`${log.id}-${log.type}-${index}`} log={log} />
                        ))}
                    </ul>
                </InfiniteScroll>
            )}
        </DashboardLayout>
    );
}

function LogRow({ log }: { log: TActivityLog }) {
    const [open, setOpen] = useState(false);
    const { icon: Icon, label } = TYPES[log.type] ?? { icon: Clock, label: OTHER_TYPES[log.type] ?? log.type };
    const properties = log.properties ?? {};
    const inline = Object.entries(INLINE_PROPERTIES).filter(([key]) => properties[key] != null);
    const hasDetails = ["old", "new", "attributes"].some((key) => key in properties);

    return (
        <li className="flex items-start gap-3 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-secondary">
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{log.description}</span>
                    <Badge variant="secondary">{label}</Badge>
                </div>
                <p className="text-body-xs text-fg-muted">
                    {log.causer?.name || "النظام"}
                    {inline.map(([key, name]) => ` · ${name}: ${String(properties[key])}`)}
                </p>
                {hasDetails && (
                    <button
                        type="button"
                        onClick={() => setOpen((value) => !value)}
                        aria-expanded={open}
                        className="mt-1 inline-flex min-h-6 items-center gap-1 rounded-sm text-body-xs font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {open ? "إخفاء التفاصيل" : "عرض التفاصيل"}
                        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                )}
                {open && <JsonView data={properties} />}
            </div>
            <time dateTime={log.created_at} className="shrink-0 text-body-xs text-fg-muted">
                {logTime(log.created_at)}
            </time>
        </li>
    );
}
