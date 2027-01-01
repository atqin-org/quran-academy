import { useEffect, useMemo, useState } from "react";
import { Head } from "@inertiajs/react";
import axios from "axios";
import { format } from "date-fns";
import { Loader2, Users, X } from "lucide-react";
import { toast } from "sonner";
import Banner from "@/Components/shared/Banner";
import DateInput from "@/Components/shared/DateInput";
import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import EmptyState from "@/Components/shared/EmptyState";
import Field from "@/Components/shared/Field";
import PageHeader from "@/Components/shared/PageHeader";
import SearchInput from "@/Components/shared/SearchInput";
import SectionCard from "@/Components/shared/SectionCard";
import Segmented from "@/Components/shared/Segmented";
import { Button } from "@/Components/ui/button";
import { Checkbox } from "@/Components/ui/checkbox";
import { Input } from "@/Components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";

interface Named {
    id: number;
    name: string;
}

interface StudentRow {
    id: number;
    name: string;
    club: string | null;
    category: string | null;
    group: string | null;
    sessions_credit: number;
    unlimited: boolean;
    archived: boolean;
}

interface Report {
    students: number;
    attendance: number;
    credits_refunded: number;
    memorization_records: number;
    memorization_position: number;
    repetitions: number;
    credits: { id: number; name: string; before: number; after: number }[];
}

type DataResetProps = PageProps<{
    clubs: Named[];
    categories: { id: number; display_name: string }[];
    confirmation: string;
    preselected: StudentRow | null;
}>;

type CreditsMode = "none" | "zero" | "value" | "recalculate";

const ALL = "all";
const NONE = "none";
/** Balance changes listed in the preview before "and N more". */
const LISTED = 40;

const errorMessage = (error: unknown, fallback: string): string => {
    if (!axios.isAxiosError(error)) {
        return fallback;
    }
    const data = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    return Object.values(data?.errors ?? {})[0]?.[0] ?? data?.message ?? fallback;
};

const studentsLabel = (count: number) => (count === 1 ? "طالب واحد" : count === 2 ? "طالبان" : `${count} طالبًا`);
const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : String(value));
const toDate = (date: Date | undefined) => (date ? format(date, "yyyy-MM-dd") : null);

export default function DataReset({ auth, clubs, categories, confirmation, preselected }: DataResetProps) {
    const [view, setView] = useState<"reset" | "credits">("reset");

    // Who
    const [by, setBy] = useState<"class" | "students">(preselected ? "students" : "class");
    const [clubId, setClubId] = useState<string>(NONE);
    const [categoryId, setCategoryId] = useState<string>(ALL);
    const [groupId, setGroupId] = useState<string>(ALL);
    const [groups, setGroups] = useState<Named[]>([]);
    const [picked, setPicked] = useState<StudentRow[]>(preselected ? [preselected] : []);
    const [search, setSearch] = useState("");
    const [found, setFound] = useState<StudentRow[]>([]);

    // What
    const [attendance, setAttendance] = useState(false);
    const [refund, setRefund] = useState(true);
    const [records, setRecords] = useState(false);
    const [position, setPosition] = useState(false);
    const [repetitions, setRepetitions] = useState(false);
    const [creditsMode, setCreditsMode] = useState<CreditsMode>("none");
    const [creditsValue, setCreditsValue] = useState("");
    const [from, setFrom] = useState<Date | undefined>();
    const [to, setTo] = useState<Date | undefined>();

    // Check, then apply
    const [preview, setPreview] = useState<Report | null>(null);
    const [previewing, setPreviewing] = useState(false);
    const [backup, setBackup] = useState(true);
    const [typed, setTyped] = useState("");
    const [applying, setApplying] = useState(false);
    const [done, setDone] = useState<{ report: Report; backup: string | null } | null>(null);

    // Balances typed one by one
    const [rows, setRows] = useState<StudentRow[]>([]);
    const [total, setTotal] = useState(0);
    const [limit, setLimit] = useState(0);
    const [loadingRows, setLoadingRows] = useState(false);
    const [typedCredits, setTypedCredits] = useState<Record<number, string>>({});
    const [savingCredits, setSavingCredits] = useState(false);

    const scope = useMemo(
        () =>
            by === "students"
                ? { student_ids: picked.map((student) => student.id) }
                : {
                      all: clubId === ALL && categoryId === ALL,
                      club_id: clubId === ALL || clubId === NONE ? null : Number(clubId),
                      category_id: categoryId === ALL ? null : Number(categoryId),
                      group_id: groupId === ALL ? null : Number(groupId),
                  },
        [by, picked, clubId, categoryId, groupId]
    );
    const scopeKey = JSON.stringify(scope);
    const hasScope = by === "students" ? picked.length > 0 : clubId !== NONE;

    const options = useMemo(
        () => ({
            attendance,
            refund_credits: refund,
            memorization_records: records,
            memorization_position: position,
            repetitions,
            credits: creditsMode === "none" ? null : creditsMode,
            credits_value: creditsMode === "value" && creditsValue !== "" && creditsValue !== "-" ? Number(creditsValue) : null,
            from: toDate(from),
            to: toDate(to),
        }),
        [attendance, refund, records, position, repetitions, creditsMode, creditsValue, from, to]
    );
    const optionsKey = JSON.stringify(options);
    const hasOptions = attendance || records || position || repetitions || creditsMode !== "none";
    const usesDates = attendance || records || repetitions;

    // A preview only stands for the choices it was made from.
    useEffect(() => {
        setPreview(null);
        setDone(null);
        setTyped("");
    }, [scopeKey, optionsKey]);

    // The groups of the chosen class.
    useEffect(() => {
        setGroupId(ALL);
        if (clubId === ALL || clubId === NONE || categoryId === ALL) {
            setGroups([]);
            return;
        }
        let current = true;
        axios
            .get(route("groups.index"), { params: { club_id: clubId, category_id: categoryId } })
            .then(({ data }) => current && setGroups(data.groups ?? []))
            .catch(() => current && setGroups([]));
        return () => {
            current = false;
        };
    }, [clubId, categoryId]);

    // Students matching the name being typed.
    useEffect(() => {
        const term = search.trim();
        if (term.length < 2) {
            setFound([]);
            return;
        }
        let current = true;
        const timer = setTimeout(() => {
            axios
                .get(route("admin.dataReset.students"), { params: { search: term } })
                .then(({ data }) => current && setFound((data.students as StudentRow[]).slice(0, 12)))
                .catch(() => current && setFound([]));
        }, 300);
        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [search]);

    // The chosen students with their balances.
    const loadRows = () => {
        if (!hasScope) {
            setRows([]);
            setTotal(0);
            return;
        }
        setLoadingRows(true);
        const params =
            by === "students"
                ? { ids: picked.map((student) => student.id) }
                : { club_id: scope.club_id, category_id: scope.category_id, group_id: scope.group_id, all: scope.all ? 1 : 0 };
        axios
            .get(route("admin.dataReset.students"), { params })
            .then(({ data }) => {
                setRows(data.students);
                setTotal(data.total);
                setLimit(data.limit);
                setTypedCredits({});
            })
            .catch((error) => toast.error(errorMessage(error, "تعذّر تحميل الطلاب")))
            .finally(() => setLoadingRows(false));
    };
    useEffect(loadRows, [scopeKey]); // eslint-disable-line react-hooks/exhaustive-deps

    const runPreview = () => {
        setPreviewing(true);
        axios
            .post(route("admin.dataReset.preview"), { scope, options })
            .then(({ data }) => setPreview(data))
            .catch((error) => toast.error(errorMessage(error, "تعذّرت المعاينة")))
            .finally(() => setPreviewing(false));
    };

    const apply = () => {
        setApplying(true);
        axios
            .post(route("admin.dataReset.apply"), { scope, options, backup, confirmation: typed })
            .then(({ data }) => {
                toast.success(data.message);
                setPreview(null);
                setTyped("");
                setDone({ report: data.report, backup: data.backup });
                loadRows();
            })
            .catch((error) => toast.error(errorMessage(error, "تعذّر تصحيح البيانات")))
            .finally(() => setApplying(false));
    };

    const changedCredits = rows
        .filter((row) => !row.unlimited)
        .map((row) => ({ id: row.id, text: typedCredits[row.id] }))
        .filter(({ id, text }) => text !== undefined && /^-?\d+$/.test(text) && Number(text) !== rows.find((row) => row.id === id)?.sessions_credit)
        .map(({ id, text }) => ({ id, credit: Number(text) }));

    const saveCredits = () => {
        setSavingCredits(true);
        axios
            .put(route("admin.dataReset.credits"), { credits: changedCredits })
            .then(({ data }) => {
                toast.success(data.message);
                loadRows();
            })
            .catch((error) => toast.error(errorMessage(error, "تعذّر حفظ الأرصدة")))
            .finally(() => setSavingCredits(false));
    };

    const nothingToChange =
        preview !== null &&
        preview.attendance + preview.memorization_records + preview.memorization_position + preview.repetitions + preview.credits.length === 0;

    return (
        <DashboardLayout user={auth.user}>
            <Head title="تصحيح البيانات" />
            <PageHeader
                title="تصحيح البيانات"
                description="امسح أو صحّح ما سُجّل خطأً، لطالب واحد أو لنادٍ كامل. الطلاب والموظفون والمدفوعات لا تُمسّ."
            />

            <div className="flex max-w-3xl flex-col gap-6">
                <SectionCard title="١. مَن" description={hasScope && by === "class" ? studentsLabel(total) : undefined}>
                    <Segmented<"class" | "students">
                        label="طريقة الاختيار"
                        value={by}
                        onValueChange={setBy}
                        options={[
                            { value: "class", label: "نادٍ أو فئة" },
                            { value: "students", label: "طلاب بعينهم" },
                        ]}
                        className="w-fit"
                    />

                    {by === "class" ? (
                        <div className="grid gap-5 sm:grid-cols-3">
                            <Field label="النادي" htmlFor="reset-club">
                                <Select value={clubId} onValueChange={setClubId}>
                                    <SelectTrigger id="reset-club">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={NONE}>اختر النادي</SelectItem>
                                        {clubs.map((club) => (
                                            <SelectItem key={club.id} value={String(club.id)}>
                                                {club.name}
                                            </SelectItem>
                                        ))}
                                        <SelectItem value={ALL}>كل النوادي</SelectItem>
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field label="الفئة" htmlFor="reset-category">
                                <Select value={categoryId} onValueChange={setCategoryId} disabled={clubId === NONE}>
                                    <SelectTrigger id="reset-category">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={ALL}>كل الفئات</SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem key={category.id} value={String(category.id)}>
                                                {category.display_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field label="الفوج" htmlFor="reset-group">
                                <Select value={groupId} onValueChange={setGroupId} disabled={groups.length === 0}>
                                    <SelectTrigger id="reset-group">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={ALL}>كل الأفواج</SelectItem>
                                        {groups.map((group) => (
                                            <SelectItem key={group.id} value={String(group.id)}>
                                                فوج {group.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            <SearchInput value={search} onValueChange={setSearch} placeholder="ابحث باسم الطالب" className="sm:w-full" />
                            {found.length > 0 && (
                                <ul className="divide-y rounded-xl border">
                                    {found.map((student) => {
                                        const isPicked = picked.some((item) => item.id === student.id);
                                        return (
                                            <li key={student.id}>
                                                <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-canvas dark:hover:bg-subtle">
                                                    <Checkbox
                                                        checked={isPicked}
                                                        onCheckedChange={(checked) =>
                                                            setPicked((current) =>
                                                                checked === true
                                                                    ? [...current.filter((item) => item.id !== student.id), student]
                                                                    : current.filter((item) => item.id !== student.id)
                                                            )
                                                        }
                                                    />
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-semibold">{student.name}</span>
                                                        <span className="block text-body-xs text-fg-muted">
                                                            {[student.club, student.category, student.group && `فوج ${student.group}`, student.archived && "مؤرشف"]
                                                                .filter(Boolean)
                                                                .join(" · ")}
                                                        </span>
                                                    </span>
                                                </label>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            {picked.length > 0 ? (
                                <div className="flex flex-wrap gap-2" aria-label="الطلاب المختارون">
                                    {picked.map((student) => (
                                        <span key={student.id} className="inline-flex items-center gap-1 rounded-full bg-subtle py-1 pe-1 ps-3 text-body-sm">
                                            {student.name}
                                            <button
                                                type="button"
                                                aria-label={`إزالة ${student.name}`}
                                                onClick={() => setPicked((current) => current.filter((item) => item.id !== student.id))}
                                                className="rounded-full p-1 text-fg-muted hover:bg-subtle-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-body-sm text-fg-muted">لم تختر أي طالب بعد.</p>
                            )}
                        </div>
                    )}
                </SectionCard>

                <Segmented<"reset" | "credits">
                    label="نوع التصحيح"
                    value={view}
                    onValueChange={setView}
                    options={[
                        { value: "reset", label: "مسح وتصحيح" },
                        { value: "credits", label: "أرصدة الحصص واحدًا واحدًا" },
                    ]}
                    className="w-fit"
                />

                {view === "reset" ? (
                    <>
                        <SectionCard title="٢. ماذا" description="اختر واحدًا أو أكثر. كل اختيار مستقل عن غيره.">
                            <Choice
                                id="reset-attendance"
                                checked={attendance}
                                onChange={setAttendance}
                                title="الحضور"
                                text="تُحذف سجلات الحضور، ومعها ما سُجّل في الحصص نفسها من حفظ وتكرار."
                            >
                                {attendance && (
                                    <label className="flex cursor-pointer items-center gap-2 text-body-sm">
                                        <Checkbox checked={refund} onCheckedChange={(checked) => setRefund(checked === true)} />
                                        إرجاع الحصص المخصومة إلى رصيد الطلاب
                                    </label>
                                )}
                            </Choice>
                            <Choice
                                id="reset-records"
                                checked={records}
                                onChange={setRecords}
                                title="الحفظ · ما سُجّل في الحصص"
                                text="يُزال الحزب والثمن والتقييم والملاحظة من الحصص. الحضور يبقى."
                            />
                            <Choice
                                id="reset-position"
                                checked={position}
                                onChange={setPosition}
                                title="الحفظ · موضع الطالب"
                                text="يعود الطالب إلى «لم يبدأ بعد» في الاتجاهين."
                            />
                            <Choice
                                id="reset-repetitions"
                                checked={repetitions}
                                onChange={setRepetitions}
                                title="التكرار"
                                text="تُحذف المقاطع المكرَّرة ونتائج أثمانها."
                            />

                            {usesDates && (
                                <div className="grid gap-5 rounded-xl bg-subtle p-4 sm:grid-cols-2">
                                    <Field label="من تاريخ (اختياري)" htmlFor="reset-from" hint="يحدّ الحضور والحفظ المسجّل والتكرار بحصص هذه الفترة.">
                                        <DateInput id="reset-from" value={from} onChange={setFrom} />
                                    </Field>
                                    <Field label="إلى تاريخ (اختياري)" htmlFor="reset-to">
                                        <DateInput id="reset-to" value={to} onChange={setTo} />
                                    </Field>
                                </div>
                            )}

                            <Field
                                label="رصيد الحصص"
                                hint={
                                    creditsMode === "recalculate"
                                        ? "الأشهر المدفوعة × حصص الشهر الحالية للنادي، ناقص الحصص المستهلكة. المدفوعات لا تتغيّر."
                                        : "الطلاب المعفون (اشتراك 0) لا رصيد لهم ولا يتغيّرون."
                                }
                            >
                                <Segmented<CreditsMode>
                                    label="رصيد الحصص"
                                    value={creditsMode}
                                    onValueChange={setCreditsMode}
                                    options={[
                                        { value: "none", label: "كما هو" },
                                        { value: "zero", label: "صفر" },
                                        { value: "value", label: "عدد محدّد" },
                                        { value: "recalculate", label: "إعادة الحساب" },
                                    ]}
                                    className="w-fit max-w-full flex-wrap"
                                />
                                {creditsMode === "value" && (
                                    <SignedInput
                                        aria-label="عدد الحصص"
                                        className="w-32"
                                        placeholder="مثال: 12"
                                        value={creditsValue}
                                        onValueChange={setCreditsValue}
                                    />
                                )}
                            </Field>
                        </SectionCard>

                        <SectionCard title="٣. معاينة ثم تنفيذ">
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    variant="outline"
                                    onClick={runPreview}
                                    disabled={!hasScope || !hasOptions || previewing || (creditsMode === "value" && options.credits_value === null)}
                                >
                                    {previewing && <Loader2 className="h-4 w-4 animate-spin" />}
                                    معاينة ما سيتغيّر
                                </Button>
                                {(!hasScope || !hasOptions) && (
                                    <span className="text-body-sm text-fg-muted">
                                        {!hasScope ? "اختر أولًا من تريد تصحيح بياناتهم." : "اختر ما تريد تصحيحه."}
                                    </span>
                                )}
                            </div>

                            {preview && (
                                <>
                                    <ReportList report={preview} />
                                    {nothingToChange ? (
                                        <Banner title="لا شيء يتغيّر">لا توجد بيانات مطابقة لما اخترت.</Banner>
                                    ) : (
                                        <div className="flex flex-col gap-4 border-t pt-5">
                                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                                                <Checkbox checked={backup} onCheckedChange={(checked) => setBackup(checked === true)} />
                                                إنشاء نسخة احتياطية أولًا
                                            </label>
                                            {!backup && (
                                                <Banner tone="warning" title="بدون نسخة احتياطية لا يمكن التراجع">
                                                    ما يُمسح لا يُستعاد إلا من نسخة احتياطية.
                                                </Banner>
                                            )}
                                            <Field
                                                label={`اكتب «${confirmation}» للتأكيد`}
                                                htmlFor="reset-confirmation"
                                                className="sm:max-w-xs"
                                            >
                                                <Input
                                                    id="reset-confirmation"
                                                    value={typed}
                                                    onChange={(event) => setTyped(event.target.value)}
                                                    autoComplete="off"
                                                />
                                            </Field>
                                            <Button
                                                variant="destructive"
                                                className="w-fit"
                                                onClick={apply}
                                                disabled={typed.trim() !== confirmation || applying}
                                            >
                                                {applying && <Loader2 className="h-4 w-4 animate-spin" />}
                                                تنفيذ التصحيح
                                            </Button>
                                        </div>
                                    )}
                                </>
                            )}

                            {done && (
                                <>
                                    <Banner tone="success" title="تم تصحيح البيانات">
                                        {done.backup ? `نسخة احتياطية قبل التصحيح: ${done.backup}` : "لم تُنشأ نسخة احتياطية."}
                                    </Banner>
                                    <ReportList report={done.report} />
                                </>
                            )}
                        </SectionCard>
                    </>
                ) : (
                    <SectionCard
                        title="أرصدة الحصص"
                        description="اكتب الرصيد الجديد لكل طالب تريد تغييره، ثم احفظ."
                        action={
                            <Button onClick={saveCredits} disabled={changedCredits.length === 0 || savingCredits}>
                                {savingCredits && <Loader2 className="h-4 w-4 animate-spin" />}
                                {changedCredits.length > 0 ? `حفظ ${changedCredits.length}` : "حفظ"}
                            </Button>
                        }
                    >
                        {!hasScope ? (
                            <EmptyState icon={Users} title="اختر الطلاب أولًا" description="اختر ناديًا أو طلابًا بعينهم في الأعلى لتظهر أرصدتهم هنا." />
                        ) : loadingRows ? (
                            <p className="text-body-sm text-fg-muted">جارٍ تحميل الطلاب...</p>
                        ) : rows.length === 0 ? (
                            <EmptyState icon={Users} title="لا طلاب" description="لا يوجد طلاب فيما اخترت." />
                        ) : (
                            <>
                                {total > rows.length && (
                                    <Banner title={`يظهر أول ${limit} من ${total}`}>ضيّق الاختيار بالفئة أو الفوج لتصل إلى الباقين.</Banner>
                                )}
                                <ul className="divide-y rounded-xl border">
                                    {rows.map((row) => (
                                        <li key={row.id} className="flex items-center justify-between gap-4 px-4 py-3">
                                            <span className="min-w-0">
                                                <span className="block truncate text-sm font-semibold">{row.name}</span>
                                                <span className="block truncate text-body-xs text-fg-muted">
                                                    {[row.category, row.group && `فوج ${row.group}`, row.archived && "مؤرشف", `الرصيد الحالي: ${signed(row.sessions_credit)}`]
                                                        .filter(Boolean)
                                                        .join(" · ")}
                                                </span>
                                            </span>
                                            {row.unlimited ? (
                                                <span className="shrink-0 text-body-sm text-fg-muted">معفى · بلا رصيد</span>
                                            ) : (
                                                <SignedInput
                                                    aria-label={`رصيد ${row.name}`}
                                                    className="w-24 shrink-0"
                                                    value={typedCredits[row.id] ?? String(row.sessions_credit)}
                                                    onValueChange={(value) => setTypedCredits((current) => ({ ...current, [row.id]: value }))}
                                                />
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </SectionCard>
                )}
            </div>
        </DashboardLayout>
    );
}

/** One thing that can be reset: a tick box with what it means. */
function Choice({
    id,
    checked,
    onChange,
    title,
    text,
    children,
}: {
    id: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    title: string;
    text: string;
    children?: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-3">
            <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
                <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value === true)} className="mt-0.5" />
                <span>
                    <span className="block text-sm font-semibold">{title}</span>
                    <span className="block text-body-sm text-fg-muted">{text}</span>
                </span>
            </label>
            {children && <div className="ps-7">{children}</div>}
        </div>
    );
}

/** Whole number that may be negative: a student can owe sessions. */
function SignedInput({
    value,
    onValueChange,
    ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & { value: string; onValueChange: (value: string) => void }) {
    return (
        <Input
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={value}
            onChange={(event) => {
                const next = event.target.value.replace(/[^\d-]/g, "");
                onValueChange((next.startsWith("-") ? "-" : "") + next.replace(/-/g, "").slice(0, 4));
            }}
            {...props}
        />
    );
}

function ReportList({ report }: { report: Report }) {
    const extra = report.credits.length - LISTED;

    return (
        <div className="flex flex-col gap-4 rounded-xl bg-subtle p-4">
            <DetailList>
                <DetailRow label="الطلاب المعنيون">{studentsLabel(report.students)}</DetailRow>
                <DetailRow label="سجلات حضور تُحذف">{String(report.attendance)}</DetailRow>
                <DetailRow label="حصص تعود إلى الأرصدة">{String(report.credits_refunded)}</DetailRow>
                <DetailRow label="حصص يُزال منها الحفظ">{String(report.memorization_records)}</DetailRow>
                <DetailRow label="طلاب يعودون إلى «لم يبدأ»">{String(report.memorization_position)}</DetailRow>
                <DetailRow label="مقاطع تكرار تُحذف">{String(report.repetitions)}</DetailRow>
                <DetailRow label="أرصدة تتغيّر">{String(report.credits.length)}</DetailRow>
            </DetailList>
            {report.credits.length > 0 && (
                <ul className="divide-y rounded-lg border bg-card text-sm">
                    {report.credits.slice(0, LISTED).map((change) => (
                        <li key={change.id} className="flex items-center justify-between gap-4 px-3 py-2">
                            <span className="min-w-0 truncate">{change.name}</span>
                            <bdi dir="ltr" className="shrink-0 font-semibold">
                                {signed(change.before)} → {signed(change.after)}
                            </bdi>
                        </li>
                    ))}
                    {extra > 0 && <li className="px-3 py-2 text-fg-muted">و{extra} آخرون</li>}
                </ul>
            )}
        </div>
    );
}
