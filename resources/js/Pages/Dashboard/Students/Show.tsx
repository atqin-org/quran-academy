import { useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import { format, parseISO } from "date-fns";
import { arDZ } from "date-fns/locale";
import { CalendarDays, CalendarX2, ChartLine, Check, Eraser, Pencil, Percent, Phone, Plus, ShieldCheck, X } from "lucide-react";
import { CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import BalanceCard from "@/Components/shared/BalanceCard";
import Banner from "@/Components/shared/Banner";
import DateInput from "@/Components/shared/DateInput";
import DateTile from "@/Components/shared/DateTile";
import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import ProgressRow from "@/Components/shared/ProgressRow";
import SectionCard from "@/Components/shared/SectionCard";
import StatCard from "@/Components/shared/StatCard";
import { StatusTag } from "@/Components/shared/StatusTag";
import type { Rating } from "@/Components/Repetitions/types";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/Components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { ATTENDANCE, money, RATING, type AttendanceStatus } from "@/lib/domain";
import { PageProps } from "@/types";

interface Guardian {
    name: string | null;
    phone: string | null;
}

interface RecentSession {
    id: number;
    session_id: number;
    date: string | null;
    status: AttendanceStatus;
    reason: string | null;
    hizb_number: number | null;
    thoman_number: number | null;
    rating: Rating | null;
}

interface Props extends PageProps {
    student: {
        id: number;
        name: string;
        birthdate: string | null;
        gender: "male" | "female";
        subscription: number;
        sessions_credit: number;
        insurance_expire_at: string | null;
        is_archived: boolean;
        club: { id: number; name: string } | null;
        category: { id: number; name: string } | null;
        father: Guardian | null;
        mother: Guardian | null;
        memorization_direction?: "ascending" | "descending";
    };
    sessionsPerMonth: number;
    lastPayment: { id: number; value: number; created_at: string } | null;
    testedHizbsCount: number;
    recentSessions: RecentSession[];
    dualProgress: {
        ascending: number;
        descending: number;
        total: number;
        last_hizb_ascending: number | null;
        last_hizb_descending: number | null;
    };
    attendanceStats: { present: number; absent: number; excused: number; total: number; rate: number };
    progressTimeline: { date: string; progress: number }[];
    filters: { range: string; start_date: string | null; end_date: string | null };
}

const RANGES = [
    { value: "all", label: "كل الوقت" },
    { value: "week", label: "آخر أسبوع" },
    { value: "month", label: "آخر شهر" },
    { value: "3months", label: "آخر 3 أشهر" },
    { value: "6months", label: "آخر 6 أشهر" },
    { value: "year", label: "آخر سنة" },
    { value: "custom", label: "فترة محددة" },
];

const progressChart = { progress: { label: "التقدم", color: "hsl(var(--progress-hifdh))" } } satisfies ChartConfig;

const attendanceChart = {
    present: { label: ATTENDANCE.present.label, color: ATTENDANCE.present.color },
    absent: { label: ATTENDANCE.absent.label, color: ATTENDANCE.absent.color },
    excused: { label: ATTENDANCE.excused.label, color: ATTENDANCE.excused.color },
} satisfies ChartConfig;

const longDate = (date: string | Date) => format(new Date(date), "dd/MM/yyyy");

export default function Show({
    auth,
    student,
    sessionsPerMonth,
    lastPayment,
    testedHizbsCount,
    recentSessions,
    dualProgress,
    attendanceStats,
    progressTimeline,
    filters,
}: Props) {
    const [range, setRange] = useState(filters.range || "all");
    const [from, setFrom] = useState<Date | undefined>(filters.start_date ? parseISO(filters.start_date) : undefined);
    const [to, setTo] = useState<Date | undefined>(filters.end_date ? parseISO(filters.end_date) : undefined);

    const visit = (data: Record<string, string>) =>
        router.visit(route("students.show", student.id), { data, preserveState: true, preserveScroll: true });

    const changeRange = (value: string) => {
        setRange(value);
        if (value !== "custom") {
            visit({ range: value });
        }
    };

    const insured = student.insurance_expire_at !== null && new Date() <= new Date(student.insurance_expire_at);

    return (
        <DashboardLayout user={auth.user}>
            <Head title={student.name} />
            <PageHeader
                title={student.name}
                breadcrumbs={[{ label: "الطلاب", href: route("students.index") }]}
                description={[`رقم ${student.id}`, student.club?.name, student.category?.name].filter(Boolean).join(" · ")}
                badge={student.is_archived && <Badge variant="secondary">مؤرشف</Badge>}
                actions={
                    <>
                        {auth.user.role === "admin" && (
                            <Button variant="ghost" asChild>
                                <Link href={route("admin.dataReset.index", { student: student.id })}>
                                    <Eraser className="h-4 w-4" />
                                    تصحيح البيانات
                                </Link>
                            </Button>
                        )}
                        {!student.is_archived && (
                            <Button variant="outline" asChild>
                                <Link href={route("students.edit", student.id)}>
                                    <Pencil className="h-4 w-4" />
                                    تعديل البيانات
                                </Link>
                            </Button>
                        )}
                    </>
                }
            />

            {student.is_archived && (
                <Banner title="هذا الطالب مؤرشف">سجلاته محفوظة للاطلاع، ولا يظهر في قوائم الحضور.</Banner>
            )}

            <div className="flex flex-wrap items-center gap-2">
                <Select value={range} onValueChange={changeRange}>
                    <SelectTrigger className="w-44" aria-label="الفترة">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {RANGES.map(({ value, label }) => (
                            <SelectItem key={value} value={value}>
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {range === "custom" && (
                    <>
                        <div className="w-44">
                            <DateInput value={from} onChange={setFrom} max={new Date()} placeholder="من" />
                        </div>
                        <div className="w-44">
                            <DateInput value={to} onChange={setTo} max={new Date()} placeholder="إلى" />
                        </div>
                        <Button
                            disabled={!from || !to}
                            onClick={() =>
                                from &&
                                to &&
                                visit({
                                    range: "custom",
                                    start_date: format(from, "yyyy-MM-dd"),
                                    end_date: format(to, "yyyy-MM-dd"),
                                })
                            }
                        >
                            تطبيق
                        </Button>
                    </>
                )}
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <StatCard label="الحصص" value={attendanceStats.total} icon={CalendarDays} accent="info" />
                <StatCard label="حاضر" value={attendanceStats.present} icon={Check} accent="success" />
                <StatCard label="معذور" value={attendanceStats.excused} icon={ShieldCheck} accent="warning" />
                <StatCard label="غائب" value={attendanceStats.absent} icon={X} accent="danger" />
                <StatCard
                    label="نسبة الحضور"
                    value={`${attendanceStats.rate}%`}
                    icon={Percent}
                    accent="info"
                    className="col-span-2 lg:col-span-1"
                />
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-h4 font-bold">الرصيد</h2>
                        {!student.is_archived && (
                            <Button asChild>
                                <Link href={route("students.payment.show", student.id)}>
                                    <Plus className="h-4 w-4" />
                                    تسجيل دفعة
                                </Link>
                            </Button>
                        )}
                    </div>
                    <BalanceCard
                        credit={student.sessions_credit}
                        subscription={student.subscription}
                        sessionsPerMonth={sessionsPerMonth}
                        lastPayment={lastPayment && `${money(lastPayment.value)} · ${longDate(lastPayment.created_at)}`}
                    />

                    <SectionCard title="التقدّم في القرآن">
                        <div className="flex flex-col gap-3">
                            <ProgressRow label="حفظ" value={dualProgress.total} />
                            <ProgressRow label="تكرار" value={testedHizbsCount} tone="tikrar" />
                        </div>
                        <EnvelopeBar ascending={dualProgress.ascending} descending={dualProgress.descending} />
                        <DetailList>
                            <DetailRow label="الاتجاه">
                                {student.memorization_direction === "ascending" ? "تصاعدي (1 ← 60)" : "تنازلي (60 ← 1)"}
                            </DetailRow>
                            <DetailRow label="من البداية">
                                {dualProgress.last_hizb_ascending && `الأحزاب 1 إلى ${dualProgress.last_hizb_ascending}`}
                            </DetailRow>
                            <DetailRow label="من النهاية">
                                {dualProgress.last_hizb_descending &&
                                    `الأحزاب 60 إلى ${dualProgress.last_hizb_descending}`}
                            </DetailRow>
                        </DetailList>
                    </SectionCard>

                    <SectionCard title="معلومات الطالب">
                        <DetailList>
                            <DetailRow label="النادي">{student.club?.name}</DetailRow>
                            <DetailRow label="الفئة">{student.category?.name}</DetailRow>
                            <DetailRow label="الجنس">{student.gender === "male" ? "ذكر" : "أنثى"}</DetailRow>
                            <DetailRow label="تاريخ الميلاد">
                                {student.birthdate && longDate(student.birthdate)}
                            </DetailRow>
                            <DetailRow label="التأمين">
                                <Badge dot={!insured} variant={insured ? "secondary" : "destructive"}>
                                    {student.insurance_expire_at
                                        ? `${insured ? "ساري حتى" : "منتهٍ منذ"} ${longDate(student.insurance_expire_at)}`
                                        : "غير مدفوع"}
                                </Badge>
                            </DetailRow>
                        </DetailList>
                    </SectionCard>
                </div>

                <div className="flex min-w-0 flex-col gap-4">
                    <SectionCard title="التقدّم مع الوقت" description="نسبة ما حُفظ من القرآن في الفترة المختارة">
                        {progressTimeline.length > 0 ? (
                            <ChartContainer config={progressChart} className="h-56 w-full" dir="ltr">
                                <LineChart data={progressTimeline} margin={{ top: 8, right: 0, left: 8, bottom: 0 }}>
                                    <CartesianGrid vertical={false} />
                                    <XAxis
                                        dataKey="date"
                                        reversed
                                        tickLine={false}
                                        axisLine={false}
                                        minTickGap={24}
                                        tickFormatter={(value) => format(parseISO(value), "d/M")}
                                    />
                                    <YAxis
                                        orientation="right"
                                        width={40}
                                        domain={[0, 100]}
                                        tickLine={false}
                                        axisLine={false}
                                        tickFormatter={(value) => `${value}%`}
                                    />
                                    <ChartTooltip
                                        content={
                                            <ChartTooltipContent
                                                labelFormatter={(label) =>
                                                    format(parseISO(label), "dd MMMM yyyy", { locale: arDZ })
                                                }
                                            />
                                        }
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="progress"
                                        stroke="var(--color-progress)"
                                        strokeWidth={2}
                                        dot={false}
                                        activeDot={{ r: 5 }}
                                    />
                                </LineChart>
                            </ChartContainer>
                        ) : (
                            <EmptyState
                                icon={ChartLine}
                                title="لا حفظ مسجّل في هذه الفترة"
                                description="يظهر التقدم بعد أول حصة يُسجَّل فيها الحفظ."
                                className="py-6"
                            />
                        )}
                    </SectionCard>

                    <AttendanceSplit stats={attendanceStats} />

                    <SectionCard title="أولياء الأمر">
                        {student.father || student.mother ? (
                            <div className="flex flex-col gap-4">
                                <GuardianRow relation="الأب" guardian={student.father} />
                                <GuardianRow relation="الأم" guardian={student.mother} />
                            </div>
                        ) : (
                            <p className="text-body-md text-fg-muted">لم تُسجَّل بيانات ولي الأمر بعد.</p>
                        )}
                    </SectionCard>

                    <SectionCard title="آخر الحصص">
                        {recentSessions.length === 0 ? (
                            <EmptyState
                                icon={CalendarX2}
                                title="لا حصص بعد"
                                description="تظهر هنا آخر الحصص بعد تسجيل الحضور."
                                className="py-6"
                            />
                        ) : (
                            <ul className="-my-3 divide-y">
                                {recentSessions.map((session) => (
                                    <li key={session.id} className="flex items-center gap-3 py-3">
                                        <DateTile date={session.date ?? ""} />
                                        <div className="min-w-0 flex-1">
                                            <div className="text-sm font-semibold">
                                                الجلسة {session.session_id}
                                                {session.date &&
                                                    ` · ${format(parseISO(session.date), "EEEE", { locale: arDZ })}`}
                                            </div>
                                            <div className="text-body-xs text-fg-muted">{sessionSummary(session)}</div>
                                        </div>
                                        <StatusTag status={session.status} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </SectionCard>
                </div>
            </div>
        </DashboardLayout>
    );
}

function sessionSummary({ hizb_number, thoman_number, rating, reason }: RecentSession): string {
    if (reason) {
        return reason;
    }
    if (hizb_number === null) {
        return "لم يُسجَّل حفظ";
    }
    return [
        `الحفظ: الحزب ${hizb_number}${thoman_number ? `، الثمن ${thoman_number}` : ""}`,
        rating && RATING[rating].label,
    ]
        .filter(Boolean)
        .join(" · ");
}

/** The 60 ahzab as one bar: memorized from the start, and from the end. */
function EnvelopeBar({ ascending, descending }: { ascending: number; descending: number }) {
    return (
        <div>
            <div className="relative h-3 overflow-hidden rounded-full bg-progress-track" aria-hidden>
                <div
                    className="absolute inset-y-0 start-0 bg-progress-hifdh"
                    style={{ width: `${(ascending / 60) * 100}%` }}
                />
                <div
                    className="absolute inset-y-0 end-0 bg-progress-hifdh"
                    style={{ width: `${(descending / 60) * 100}%` }}
                />
                <div className="absolute inset-y-0 start-1/2 w-px bg-border-strong" />
            </div>
            <div className="mt-1 flex justify-between text-body-xs text-fg-muted">
                <span>الحزب 1</span>
                <span>الحزب 60</span>
            </div>
        </div>
    );
}

function AttendanceSplit({ stats }: { stats: Props["attendanceStats"] }) {
    const slices = (["present", "absent", "excused"] as const)
        .map((status) => ({ status, value: stats[status] }))
        .filter((slice) => slice.value > 0);

    if (slices.length === 0) {
        return null;
    }

    return (
        <SectionCard title="توزيع الحضور">
            <div className="flex flex-wrap items-center gap-6">
                <ChartContainer config={attendanceChart} className="aspect-square h-40">
                    <PieChart>
                        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel nameKey="status" />} />
                        <Pie
                            data={slices}
                            dataKey="value"
                            nameKey="status"
                            innerRadius={48}
                            outerRadius={72}
                            strokeWidth={0}
                            paddingAngle={2}
                        >
                            {slices.map(({ status }) => (
                                <Cell key={status} fill={ATTENDANCE[status].color} />
                            ))}
                        </Pie>
                    </PieChart>
                </ChartContainer>
                <ul className="flex flex-1 flex-col gap-2 text-sm">
                    {slices.map(({ status, value }) => (
                        <li key={status} className="flex items-center gap-2">
                            <span className={`size-2 rounded-full ${ATTENDANCE[status].dot}`} aria-hidden />
                            <span className="text-fg-secondary">{ATTENDANCE[status].label}</span>
                            <span className="ms-auto font-semibold">{value}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </SectionCard>
    );
}

function GuardianRow({ relation, guardian }: { relation: string; guardian: Guardian | null }) {
    if (!guardian) {
        return null;
    }

    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
                <div className="text-sm font-semibold">{guardian.name || relation}</div>
                <div className="text-body-xs text-fg-muted">{relation}</div>
            </div>
            {guardian.phone ? (
                <Button variant="outline" asChild>
                    <a href={`tel:${guardian.phone}`}>
                        <Phone className="h-4 w-4" />
                        <bdi dir="ltr">{guardian.phone}</bdi>
                    </a>
                </Button>
            ) : (
                <span className="text-body-sm text-fg-muted">لا رقم هاتف</span>
            )}
        </div>
    );
}
