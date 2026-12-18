import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import Banner from "@/Components/shared/Banner";
import FilterMenu from "@/Components/shared/FilterMenu";
import SearchInput from "@/Components/shared/SearchInput";
import Segmented from "@/Components/shared/Segmented";
import { money } from "@/lib/domain";
import { PageProps } from "@/types";
import { router, usePage } from "@inertiajs/react";
import axios from "axios";
import { ArrowRight, Loader2, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { categoryLabel } from "./DataTable";

type Candidate = {
    id: number;
    first_name: string;
    last_name: string;
    gender: "male" | "female";
    birthdate: string | null;
    ahzab: number | null;
    subscription: number | null;
    subscription_expire_at: string | null;
    insurance_expire_at: string | null;
    club_name: string | null;
    category_name: string | null;
};

type DataDependencies = {
    categories: {
        id: number;
        name: string;
        students_count: number;
        gender: string | null;
    }[];
    clubs: { id: number; name: string; students_count: number }[];
    genders: { gender: string; total: number }[];
};

type StudentsPageProps = PageProps & {
    dataDependencies?: DataDependencies;
};

type ServerPayment = {
    id: number;
    type: "sub" | "ins";
    value: string | number;
    status: string;
    discount: string | number | null;
    start_at: string | null;
    end_at: string | null;
};

type DuplicatePayment = ServerPayment & { overlaps_canonical: boolean };

type MergePayload = {
    duplicate: {
        id: number;
        first_name: string;
        last_name: string;
        payments: DuplicatePayment[];
    };
    canonical: {
        id: number;
        first_name: string;
        last_name: string;
        payments: ServerPayment[];
    };
};

type Decision = "transfer" | "delete";

type Props = {
    student: {
        id: string | number;
        name: string;
    };
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

const STATUS_LABELS: Record<string, string> = {
    in_time: "في الوقت",
    late: "متأخر",
    early: "مبكر",
};

function paymentTypeLabel(type: ServerPayment["type"]): string {
    return type === "ins" ? "تأمين" : "اشتراك";
}

function formatDateRange(start: string | null, end: string | null): string {
    if (!start && !end) return "—";
    const fmt = (s: string | null) =>
        s ? new Date(s.replace(" ", "T")).toLocaleDateString("ar") : "—";
    return `${fmt(start)} ← ${fmt(end)}`;
}

function ageFromBirthdate(birthdate: string | null): number | null {
    if (!birthdate) return null;
    const dob = new Date(birthdate);
    if (Number.isNaN(dob.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
    return age;
}

export default function MergeAndForceDeleteDialog({
    student,
    open,
    onOpenChange,
}: Props) {
    const { props } = usePage<StudentsPageProps>();
    const dataDependencies = props.dataDependencies;

    const [step, setStep] = useState<"pick" | "resolve" | "confirm">("pick");
    const [search, setSearch] = useState("");
    const [candidates, setCandidates] = useState<Candidate[]>([]);
    const [searching, setSearching] = useState(false);
    const [genderFilter, setGenderFilter] = useState<string[]>([]);
    const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
    const [clubFilter, setClubFilter] = useState<string[]>([]);
    const [canonical, setCanonical] = useState<Candidate | null>(null);
    const [payload, setPayload] = useState<MergePayload | null>(null);
    const [loadingPayload, setLoadingPayload] = useState(false);
    const [decisions, setDecisions] = useState<Record<number, Decision>>({});
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) {
            setStep("pick");
            setSearch("");
            setCandidates([]);
            setGenderFilter([]);
            setCategoryFilter([]);
            setClubFilter([]);
            setCanonical(null);
            setPayload(null);
            setDecisions({});
            setSubmitting(false);
        }
    }, [open]);

    useEffect(() => {
        if (step !== "pick") return;
        const q = search.trim();
        if (q.length < 2) {
            setCandidates([]);
            return;
        }
        const handle = setTimeout(() => {
            setSearching(true);
            axios
                .get(route("students.mergeCandidates"), {
                    params: {
                        q,
                        exclude: student.id,
                        gender:
                            genderFilter.length > 0 ? genderFilter : undefined,
                        categories:
                            categoryFilter.length > 0
                                ? categoryFilter
                                : undefined,
                        clubs: clubFilter.length > 0 ? clubFilter : undefined,
                    },
                })
                .then((res) => setCandidates(res.data.candidates ?? []))
                .catch(() => toast.error("تعذر البحث عن الطلاب"))
                .finally(() => setSearching(false));
        }, 300);
        return () => clearTimeout(handle);
    }, [search, step, student.id, genderFilter, categoryFilter, clubFilter]);

    const genderTotals = useMemo(() => {
        const map: Record<string, number> = {};
        dataDependencies?.genders.forEach((g) => {
            map[g.gender] = g.total;
        });
        return map;
    }, [dataDependencies]);

    const pickCanonical = (candidate: Candidate) => {
        setCanonical(candidate);
        setLoadingPayload(true);
        axios
            .get(
                route("students.mergePayload", {
                    trashed: student.id,
                    canonical: candidate.id,
                })
            )
            .then((res) => {
                const data = res.data as MergePayload;
                setPayload(data);
                if (data.duplicate.payments.length === 0) {
                    setStep("confirm");
                } else {
                    setStep("resolve");
                }
            })
            .catch(() => toast.error("تعذر تحميل المدفوعات"))
            .finally(() => setLoadingPayload(false));
    };

    const allDecided = useMemo(() => {
        if (!payload) return false;
        return payload.duplicate.payments.every(
            (p) => decisions[p.id] !== undefined
        );
    }, [payload, decisions]);

    const counts = useMemo(() => {
        const transfer = Object.values(decisions).filter(
            (d) => d === "transfer"
        ).length;
        const del = Object.values(decisions).filter(
            (d) => d === "delete"
        ).length;
        return { transfer, delete: del };
    }, [decisions]);

    const submit = () => {
        if (!canonical || !payload) return;

        const transferIds = payload.duplicate.payments
            .filter((p) => decisions[p.id] === "transfer")
            .map((p) => p.id);
        const deleteIds = payload.duplicate.payments
            .filter((p) => decisions[p.id] === "delete")
            .map((p) => p.id);

        setSubmitting(true);
        router.post(
            route("students.mergeAndDelete", {
                trashed: student.id,
                canonical: canonical.id,
            }),
            {
                transfer_payment_ids: transferIds,
                delete_payment_ids: deleteIds,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                },
                onError: () => {
                    toast.error("تعذر إتمام عملية الدمج");
                },
                onFinish: () => {
                    setSubmitting(false);
                },
            }
        );
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent dir="rtl" className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>
                        دمج وحذف نهائي للطالب: {student.name}
                    </DialogTitle>
                    <DialogDescription>
                        ابحث عن الطالب الأصلي، حدد ما يجب نقله أو حذفه من
                        مدفوعات الطالب المكرر، ثم أكد العملية.
                    </DialogDescription>
                </DialogHeader>

                {step === "pick" && (
                    <div className="flex min-w-0 flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <SearchInput
                                value={search}
                                onValueChange={setSearch}
                                placeholder="ابحث بالاسم..."
                                autoFocus
                            />
                            {dataDependencies && (
                                <>
                                    <FilterMenu
                                        label="الجنس"
                                        selected={genderFilter}
                                        onChange={setGenderFilter}
                                        options={[
                                            { value: "male", label: "الذكور", count: genderTotals.male || 0 },
                                            { value: "female", label: "الإناث", count: genderTotals.female || 0 },
                                        ]}
                                    />
                                    <FilterMenu
                                        label="الفئة"
                                        selected={categoryFilter}
                                        onChange={setCategoryFilter}
                                        options={dataDependencies.categories.map((category) => ({
                                            value: String(category.id),
                                            label: categoryLabel(category.name, category.gender),
                                            count: category.students_count,
                                        }))}
                                    />
                                    <FilterMenu
                                        label="النادي"
                                        selected={clubFilter}
                                        onChange={setClubFilter}
                                        options={dataDependencies.clubs.map((club) => ({
                                            value: String(club.id),
                                            label: club.name,
                                            count: club.students_count,
                                        }))}
                                    />
                                </>
                            )}
                        </div>
                        <div className="scrollbar-wraper h-80 divide-y overflow-y-auto rounded-xl border">
                            {searching && (
                                <p className="flex items-center justify-center gap-2 p-4 text-body-sm text-fg-muted">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    جارٍ البحث...
                                </p>
                            )}
                            {!searching && candidates.length === 0 && (
                                <p className="p-4 text-body-sm text-fg-muted">
                                    {search.trim().length < 2
                                        ? "اكتب حرفين على الأقل لبدء البحث."
                                        : "لا يوجد طالب بهذا الاسم."}
                                </p>
                            )}
                            {candidates.map((candidate) => (
                                <CandidateRow
                                    key={candidate.id}
                                    candidate={candidate}
                                    disabled={loadingPayload}
                                    onPick={() => pickCanonical(candidate)}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {step === "resolve" && payload && canonical && (
                    <div className="scrollbar-wraper grid max-h-[55vh] min-w-0 items-start gap-4 overflow-y-auto sm:grid-cols-2">
                        <PaymentColumn
                            title="مدفوعات المكرر"
                            name={`${payload.duplicate.first_name} ${payload.duplicate.last_name}`}
                        >
                            {payload.duplicate.payments.map((payment) => (
                                <PaymentCard key={payment.id} payment={payment}>
                                    {payment.overlaps_canonical && (
                                        <p className="flex items-center gap-1.5 text-body-xs text-warning-fg">
                                            <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                                            تتداخل مع دفعة للطالب الأصلي
                                        </p>
                                    )}
                                    <Segmented<Decision | "">
                                        label={`مصير دفعة ${payment.value} د.ج`}
                                        value={decisions[payment.id] ?? ""}
                                        onValueChange={(decision) =>
                                            decision !== "" &&
                                            setDecisions((previous) => ({ ...previous, [payment.id]: decision }))
                                        }
                                        options={[
                                            { value: "transfer", label: "نقل إلى الأصلي" },
                                            { value: "delete", label: "حذف" },
                                        ]}
                                    />
                                </PaymentCard>
                            ))}
                        </PaymentColumn>
                        <PaymentColumn
                            title="مدفوعات الأصلي (للاطلاع)"
                            name={`${payload.canonical.first_name} ${payload.canonical.last_name}`}
                        >
                            {payload.canonical.payments.length === 0 && (
                                <p className="text-body-sm text-fg-muted">لا مدفوعات.</p>
                            )}
                            {payload.canonical.payments.map((payment) => (
                                <PaymentCard key={payment.id} payment={payment} />
                            ))}
                        </PaymentColumn>
                    </div>
                )}

                {step === "confirm" && canonical && (
                    <Banner tone="danger" title="لا يمكن التراجع عن هذه العملية">
                        سيتم نقل <strong>{counts.transfer}</strong> دفعة إلى{" "}
                        <strong>
                            {canonical.first_name} {canonical.last_name}
                        </strong>
                        ، وحذف <strong>{counts.delete}</strong> دفعة، ثم حذف الطالب المكرر نهائيًا.
                    </Banner>
                )}

                <DialogFooter className="sm:justify-between">
                    <div>
                        {step !== "pick" && (
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => {
                                    if (step === "confirm") {
                                        setStep(
                                            payload &&
                                                payload.duplicate.payments
                                                    .length > 0
                                                ? "resolve"
                                                : "pick"
                                        );
                                    } else {
                                        setStep("pick");
                                        setCanonical(null);
                                        setPayload(null);
                                        setDecisions({});
                                    }
                                }}
                                disabled={submitting}
                            >
                                <ArrowRight className="h-4 w-4" />
                                رجوع
                            </Button>
                        )}
                    </div>
                    <div className="flex gap-2">
                        {step === "resolve" && (
                            <Button
                                type="button"
                                onClick={() => setStep("confirm")}
                                disabled={!allDecided}
                            >
                                متابعة
                            </Button>
                        )}
                        {step === "confirm" && (
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={submit}
                                disabled={submitting}
                            >
                                {submitting ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Trash2 className="h-4 w-4" />
                                )}
                                دمج وحذف نهائي
                            </Button>
                        )}
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function CandidateRow({
    candidate,
    disabled,
    onPick,
}: {
    candidate: Candidate;
    disabled: boolean;
    onPick: () => void;
}) {
    const age = ageFromBirthdate(candidate.birthdate);
    const place = [candidate.club_name, candidate.category_name, candidate.birthdate].filter(Boolean).join(" · ");

    return (
        <button
            type="button"
            onClick={onPick}
            disabled={disabled}
            className="flex w-full flex-col gap-1 p-3 text-start transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none disabled:opacity-60"
        >
            <span className="text-sm font-semibold">
                {candidate.first_name} {candidate.last_name}
                {age !== null && <span className="font-normal text-fg-muted"> · {age} سنة</span>}
            </span>
            <span className="text-body-xs text-fg-muted">{place}</span>
            <span className="flex flex-wrap gap-1.5">
                {candidate.ahzab !== null && <Badge variant="secondary">{candidate.ahzab} حزب</Badge>}
                {candidate.subscription !== null && (
                    <Badge variant="secondary">الاشتراك {money(candidate.subscription)}</Badge>
                )}
                {candidate.subscription_expire_at && (
                    <Badge variant="secondary">ينتهي {candidate.subscription_expire_at}</Badge>
                )}
                {candidate.insurance_expire_at && (
                    <Badge variant="secondary">التأمين {candidate.insurance_expire_at}</Badge>
                )}
            </span>
        </button>
    );
}

function PaymentColumn({ title, name, children }: { title: string; name: string; children: ReactNode }) {
    return (
        <section className="flex min-w-0 flex-col gap-2 rounded-xl bg-subtle p-3">
            <div>
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="text-body-xs text-fg-muted">{name}</p>
            </div>
            {children}
        </section>
    );
}

function PaymentCard({ payment, children }: { payment: ServerPayment; children?: ReactNode }) {
    return (
        <article className="flex flex-col gap-2 rounded-lg border bg-card p-3">
            <div className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span>{paymentTypeLabel(payment.type)}</span>
                <span>{money(payment.value)}</span>
            </div>
            <p className="text-body-xs text-fg-muted">
                {STATUS_LABELS[payment.status] ?? payment.status} · {formatDateRange(payment.start_at, payment.end_at)}
            </p>
            {children}
        </article>
    );
}
