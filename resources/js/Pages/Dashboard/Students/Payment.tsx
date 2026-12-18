import { useMemo, useState } from "react";
import { Head, useForm } from "@inertiajs/react";
import { ChevronLeft, ChevronRight, Loader2, Receipt, ReceiptText, ShieldCheck, Wallet } from "lucide-react";
import Banner from "@/Components/shared/Banner";
import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import EmptyState from "@/Components/shared/EmptyState";
import Field from "@/Components/shared/Field";
import PageHeader from "@/Components/shared/PageHeader";
import SectionCard from "@/Components/shared/SectionCard";
import Segmented from "@/Components/shared/Segmented";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { BALANCE, balanceTone, money, roleLabel, sessionsLabel } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { PageProps, TUser } from "@/types";

type PaymentType = "sub" | "ins";

interface Payment {
    id: number;
    type: string;
    value: number;
    start_at: string;
    end_at: string;
    created_at: string;
    user_id: number;
    user?: Pick<TUser, "id" | "name" | "last_name" | "phone" | "role"> | null;
}

interface Expectation {
    duration: number;
    sessions: number;
    change: number;
    start_at: string;
    end_at: string;
}

interface PaymentPageProps extends PageProps {
    student: {
        id: number;
        first_name: string;
        last_name: string;
        subscription: number;
        sessions_credit: number;
        insurance_expire_at: string | null;
        club?: { name: string } | null;
    };
    payments: Payment[];
    sessionsPerMonth: number;
}

const INSURANCE_FEE = 200;
const PER_PAGE = 5;

const TYPE_LABEL: Record<string, string> = { sub: "اشتراك", ins: "تأمين سنوي" };

const pad = (value: number) => String(value).padStart(2, "0");

/** `2026-08-16 14:05:00`, the shape the server stores. */
const toServerDate = (date: Date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

const shortDate = (value: string | Date | null) => {
    const date = value ? new Date(value) : null;
    return date && !isNaN(date.getTime())
        ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
        : "-";
};

const monthsLabel = (months: number) => {
    if (months === 1) {
        return "شهر";
    }
    return months === 2 ? "شهران" : `${months} أشهر`;
};

/** Insurance can be renewed in its last month, or once it has expired. */
function insuranceWindow(expiresAt: string | null): { open: boolean; until: Date } {
    const now = new Date();
    const expiry = expiresAt ? new Date(expiresAt) : null;
    const monthIndex = (date: Date) => date.getFullYear() * 12 + date.getMonth();

    const open = !expiry || monthIndex(now) >= monthIndex(expiry);
    const inLastMonth = expiry !== null && monthIndex(now) === monthIndex(expiry) && now <= expiry;
    const base = inLastMonth ? expiry : now;

    // Insurance always runs until 31 October.
    const until = new Date(base.getFullYear(), 9, 31);
    if (base >= until) {
        until.setFullYear(until.getFullYear() + 1);
    }

    return { open, until };
}

export default function PaymentPage({ auth, student, payments, sessionsPerMonth }: PaymentPageProps) {
    const exempt = Number(student.subscription) === 0;
    const insurance = useMemo(() => insuranceWindow(student.insurance_expire_at), [student.insurance_expire_at]);
    const startAt = payments[0]?.end_at ?? new Date().toISOString();

    const expectSubscription = (value: number): Expectation => {
        const duration = exempt ? 0 : Math.floor(value / student.subscription);
        const end = new Date(startAt);
        end.setMonth(end.getMonth() + duration);
        return {
            duration,
            sessions: duration * sessionsPerMonth,
            change: 0,
            start_at: startAt,
            end_at: toServerDate(end),
        };
    };

    const expectInsurance = (): Expectation => ({
        duration: 33,
        sessions: 0,
        change: 0,
        start_at: toServerDate(new Date()),
        end_at: toServerDate(insurance.until),
    });

    const { data, setData, post, errors, processing } = useForm({
        student_id: student.id,
        user_id: auth.user.id,
        type: (exempt ? "ins" : "sub") as PaymentType,
        value: exempt ? INSURANCE_FEE : 0,
        status: "in_time",
        expect: exempt ? expectInsurance() : expectSubscription(0),
    });

    const setValue = (value: number) => setData({ ...data, value, expect: expectSubscription(value) });

    const setType = (type: PaymentType) =>
        setData({
            ...data,
            type,
            value: type === "ins" ? INSURANCE_FEE : 0,
            expect: type === "ins" ? expectInsurance() : expectSubscription(0),
        });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        post(route("students.payment.store", student.id), {
            preserveScroll: true,
            onSuccess: () => setValue(0),
        });
    };

    const tone = balanceTone(student.sessions_credit, student.subscription);
    const name = `${student.first_name} ${student.last_name}`;
    const errorList = [...new Set(Object.values(errors))];

    return (
        <DashboardLayout user={auth.user}>
            <Head title={`دفع ${name}`} />
            <PageHeader
                title="دفع الطالب"
                breadcrumbs={[
                    { label: "الطلاب", href: route("students.index") },
                    { label: name, href: route("students.show", student.id) },
                ]}
                description={[name, student.club?.name].filter(Boolean).join(" · ")}
            />

            <div className="grid items-start gap-4 lg:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-xl border bg-card p-4">
                            <div className="text-body-sm text-fg-muted">رصيد الحصص</div>
                            <div className={cn("flex items-baseline gap-2", BALANCE[tone].text)}>
                                {!exempt && (
                                    <bdi dir="ltr" className="font-display text-num-lg font-bold">
                                        {student.sessions_credit}
                                    </bdi>
                                )}
                                <span className="text-body-sm">{BALANCE[tone].label}</span>
                            </div>
                        </div>
                        <div className="rounded-xl border bg-card p-4">
                            <div className="text-body-sm text-fg-muted">الاشتراك الشهري</div>
                            <div className="font-display text-num-lg font-bold">
                                {exempt ? "معفى" : money(student.subscription)}
                            </div>
                        </div>
                    </div>

                    <SectionCard title="دفعة جديدة">
                        <form onSubmit={submit} className="flex flex-col gap-5">
                            <Segmented
                                label="نوع الدفعة"
                                value={data.type}
                                onValueChange={setType}
                                options={[
                                    { value: "sub", label: "الاشتراك", disabled: exempt },
                                    { value: "ins", label: "التأمين" },
                                ]}
                            />

                            {errorList.length > 0 && (
                                <Banner tone="danger" title="لم تُسجَّل الدفعة">
                                    {errorList.map((error) => (
                                        <p key={error}>{error}</p>
                                    ))}
                                </Banner>
                            )}

                            {data.type === "sub" ? (
                                <>
                                    <Field label="اختيار سريع">
                                        <div className="grid grid-cols-3 gap-2">
                                            {[1, 2, 3].map((months) => {
                                                const selected = data.value === student.subscription * months;
                                                return (
                                                    <Button
                                                        key={months}
                                                        type="button"
                                                        variant={selected ? "default" : "outline"}
                                                        aria-pressed={selected}
                                                        onClick={() => setValue(student.subscription * months)}
                                                    >
                                                        {monthsLabel(months)}
                                                    </Button>
                                                );
                                            })}
                                        </div>
                                    </Field>
                                    <Field
                                        label="المبلغ (د.ج)"
                                        htmlFor="value"
                                        hint="يُحسب من عدد الأشهر، ويمكن تعديله."
                                        error={errors.value}
                                    >
                                        <Input
                                            id="value"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            value={data.value === 0 ? "" : data.value}
                                            placeholder="0"
                                            onChange={(event) =>
                                                setValue(Number(event.target.value.replace(/\D/g, "")))
                                            }
                                        />
                                    </Field>
                                    <DetailList className="rounded-lg bg-subtle p-4">
                                        <DetailRow label="المدة">
                                            {data.expect.duration > 0 ? monthsLabel(data.expect.duration) : "-"}
                                        </DetailRow>
                                        <DetailRow label="الحصص المضافة">
                                            {sessionsLabel(data.expect.sessions)}
                                        </DetailRow>
                                        <DetailRow label="الرصيد بعد الدفع">
                                            <bdi dir="ltr">{student.sessions_credit + data.expect.sessions}</bdi>
                                        </DetailRow>
                                        <DetailRow label="الفترة">
                                            {shortDate(data.expect.start_at)} إلى {shortDate(data.expect.end_at)}
                                        </DetailRow>
                                    </DetailList>
                                    <Button size="lg" disabled={processing || data.value <= 0}>
                                        {processing ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <Wallet className="h-4 w-4" />
                                        )}
                                        تأكيد الدفع{data.value > 0 && ` · ${money(data.value)}`}
                                    </Button>
                                </>
                            ) : (
                                <>
                                    {!insurance.open && (
                                        <Banner title={`الطالب مؤمّن حتى ${shortDate(student.insurance_expire_at)}`}>
                                            يمكن تجديد التأمين في شهره الأخير أو بعد انتهائه.
                                        </Banner>
                                    )}
                                    <Field label="المبلغ" htmlFor="insurance" hint="مبلغ التأمين ثابت.">
                                        <Input id="insurance" value={money(INSURANCE_FEE)} disabled />
                                    </Field>
                                    <DetailList className="rounded-lg bg-subtle p-4">
                                        <DetailRow label="ساري حتى">{shortDate(insurance.until)}</DetailRow>
                                        <DetailRow label="الحالة الحالية">
                                            <InsuranceState expiresAt={student.insurance_expire_at} />
                                        </DetailRow>
                                    </DetailList>
                                    <Button size="lg" disabled={processing || !insurance.open}>
                                        {processing ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <ShieldCheck className="h-4 w-4" />
                                        )}
                                        تأكيد دفع التأمين · {money(INSURANCE_FEE)}
                                    </Button>
                                </>
                            )}
                        </form>
                    </SectionCard>
                </div>

                <PaymentHistory payments={payments} />
            </div>
        </DashboardLayout>
    );
}

function InsuranceState({ expiresAt }: { expiresAt: string | null }) {
    if (!expiresAt) {
        return <span className="text-danger-fg">غير مدفوع</span>;
    }
    return new Date() > new Date(expiresAt) ? (
        <span className="text-danger-fg">منتهٍ منذ {shortDate(expiresAt)}</span>
    ) : (
        <>ساري حتى {shortDate(expiresAt)}</>
    );
}

function PaymentHistory({ payments }: { payments: Payment[] }) {
    const [type, setType] = useState("all");
    const [userId, setUserId] = useState("all");
    const [order, setOrder] = useState("newest");
    const [page, setPage] = useState(1);

    const users = useMemo(
        () => [...new Map(payments.flatMap(({ user }) => (user ? [[user.id, user] as const] : []))).values()],
        [payments]
    );

    const filtered = useMemo(
        () =>
            payments
                .filter((payment) => type === "all" || payment.type === type)
                .filter((payment) => userId === "all" || String(payment.user_id) === userId)
                .sort((a, b) => {
                    const difference = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                    return order === "newest" ? -difference : difference;
                }),
        [payments, type, userId, order]
    );

    const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const current = Math.min(page, pages);
    const visible = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

    const choose = (setter: (value: string) => void) => (value: string) => {
        setter(value);
        setPage(1);
    };

    if (payments.length === 0) {
        return (
            <SectionCard title="سجل المدفوعات">
                <EmptyState
                    icon={Receipt}
                    title="لا مدفوعات بعد"
                    description="تظهر هنا الدفعات بعد تسجيل أول دفعة لهذا الطالب."
                />
            </SectionCard>
        );
    }

    return (
        <SectionCard title="سجل المدفوعات">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <HistoryFilter
                    label="النوع"
                    value={type}
                    onChange={choose(setType)}
                    options={[
                        { value: "all", label: "الكل" },
                        { value: "sub", label: "اشتراك" },
                        { value: "ins", label: "تأمين" },
                    ]}
                />
                <HistoryFilter
                    label="بواسطة"
                    value={userId}
                    onChange={choose(setUserId)}
                    options={[
                        { value: "all", label: "الكل" },
                        ...users.map((user) => ({
                            value: String(user.id),
                            label: `${user.name} ${user.last_name ?? ""}`.trim(),
                        })),
                    ]}
                />
                <HistoryFilter
                    label="الترتيب"
                    value={order}
                    onChange={choose(setOrder)}
                    options={[
                        { value: "newest", label: "الأحدث أولًا" },
                        { value: "oldest", label: "الأقدم أولًا" },
                    ]}
                />
            </div>

            {visible.length === 0 ? (
                <EmptyState icon={Receipt} title="لا مدفوعات بهذه المرشّحات" className="py-6" />
            ) : (
                <ul className="divide-y border-y">
                    {visible.map((payment) => {
                        const Icon = payment.type === "ins" ? ShieldCheck : ReceiptText;
                        return (
                            <li key={payment.id} className="flex items-center gap-3 py-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-secondary">
                                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="text-sm font-semibold">
                                        {TYPE_LABEL[payment.type] ?? "مخيم / عطلة"}
                                    </div>
                                    <div className="text-body-xs text-fg-muted">
                                        {shortDate(payment.created_at)} ·{" "}
                                        <span
                                            title={
                                                payment.user
                                                    ? [roleLabel(payment.user.role), payment.user.phone]
                                                          .filter(Boolean)
                                                          .join(" · ")
                                                    : undefined
                                            }
                                        >
                                            {payment.user
                                                ? `${payment.user.name} ${payment.user.last_name ?? ""}`.trim()
                                                : "غير معروف"}
                                        </span>
                                    </div>
                                    <div className="text-body-xs text-fg-muted">
                                        من {shortDate(payment.start_at)} إلى {shortDate(payment.end_at)}
                                    </div>
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-1">
                                    <span className="font-display text-num-sm font-bold">{money(payment.value)}</span>
                                    <Badge dot variant="success">
                                        مدفوع
                                    </Badge>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

            {pages > 1 && (
                <div className="flex items-center justify-between text-body-sm text-fg-muted">
                    <span>
                        الصفحة {current} من {pages}
                    </span>
                    <div className="flex gap-1">
                        <Button
                            variant="outline"
                            size="icon"
                            className="size-9"
                            aria-label="الصفحة السابقة"
                            disabled={current === 1}
                            onClick={() => setPage(current - 1)}
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            className="size-9"
                            aria-label="الصفحة التالية"
                            disabled={current === pages}
                            onClick={() => setPage(current + 1)}
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}
        </SectionCard>
    );
}

function HistoryFilter({
    label,
    value,
    onChange,
    options,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
}) {
    return (
        <Field label={label}>
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger aria-label={label}>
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
        </Field>
    );
}
