import { useEffect, useMemo, useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import { format, parseISO } from "date-fns";
import { arDZ } from "date-fns/locale";
import { ArrowRight, BookOpen, Check, Loader2, Pencil, Repeat, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import Avatar from "@/Components/costume-cn/Avatar";
import StudentProgressModal from "@/Components/Repetitions/StudentProgressModal";
import StudentSessionModal from "@/Components/Repetitions/StudentSessionModal";
import type {
    AttendeeOption,
    HizbOption,
    IncomingRepetitionSection,
    Rating,
    RecentActivity,
    ThomanOption,
} from "@/Components/Repetitions/types";
import AttendancePicker from "@/Components/shared/AttendancePicker";
import Banner from "@/Components/shared/Banner";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { Switch } from "@/Components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { ATTENDANCE, ATTENDANCE_STATUSES, memorizedHizbs, RATING, type AttendanceStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { PageProps } from "@/types";

interface Student {
    id: number;
    first_name: string;
    last_name: string;
    attendance_status: AttendanceStatus | null;
    excusedReason?: string | null;
    hizb_id?: number | null;
    thoman_id?: number | null;
    memorization_rating?: Rating | null;
    memorization_remark?: string | null;
    memorization_direction?: "ascending" | "descending";
    last_hizb_ascending?: number | null;
    last_hizb_descending?: number | null;
    repetitions?: IncomingRepetitionSection[];
    tested_hizbs?: { hizb_number: number; rating: Rating | null }[];
    recent_activities?: RecentActivity[];
}

interface AttendancePageProps extends PageProps {
    session: {
        id: number;
        session_date: string;
        start_time: string | null;
        end_time: string | null;
        is_optional: boolean;
    };
    /** `can_manage` is false for a user limited to some groups when the session is for the whole category. */
    program: { id: number; name: string; group_name?: string | null; can_manage: boolean };
    students: Student[];
    attendees: AttendeeOption[];
    ahzab: HizbOption[];
    athman: ThomanOption[];
    flash?: { success?: string; error?: string };
}

/** What can be changed on the page before "حفظ التغييرات". */
interface Draft {
    status: AttendanceStatus | null;
    reason: string;
}

type RecordTab = "memorization" | "repetitions";

const savedDraft = (student: Student): Draft => ({
    status: student.attendance_status,
    reason: student.excusedReason ?? "",
});

/** Memorization and repetition can be recorded for these. */
const canRecord = (status: AttendanceStatus | null) => status === "present" || status === "late_excused";

/** Remembered in this browser, like the sidebar's state. Off until the user turns it on. */
const AUTO_SCROLL_KEY = "attendance-auto-scroll";

/**
 * Moves the list up by one student, so the next one arrives where the marked one was.
 * Runs after the row has been drawn again, since marking can change its height.
 */
function scrollPastRow(studentId: number) {
    requestAnimationFrame(() => {
        const row = document.querySelector<HTMLElement>(`[data-student-row="${studentId}"]`);
        const next = row?.nextElementSibling;
        if (!row || !next) {
            return;
        }

        let panel: HTMLElement | null = row.parentElement;
        while (panel && !(/(auto|scroll)/.test(getComputedStyle(panel).overflowY) && panel.scrollHeight > panel.clientHeight)) {
            panel = panel.parentElement;
        }

        (panel ?? window).scrollBy({
            top: next.getBoundingClientRect().top - row.getBoundingClientRect().top,
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
    });
}

export default function Attendance({
    auth,
    session,
    program,
    students: initialStudents,
    attendees,
    ahzab,
    athman,
    flash,
}: AttendancePageProps) {
    const [students, setStudents] = useState(initialStudents);
    const [changes, setChanges] = useState<Record<number, Draft>>({});
    const [isOptional, setIsOptional] = useState(session.is_optional ?? false);
    const [isSaving, setIsSaving] = useState(false);
    const [recording, setRecording] = useState<{ studentId: number; tab: RecordTab } | null>(null);
    const [progressId, setProgressId] = useState<number | null>(null);
    const [leavingTo, setLeavingTo] = useState<string | null>(null);
    const [autoScroll, setAutoScroll] = useState(
        () => typeof window !== "undefined" && localStorage.getItem(AUTO_SCROLL_KEY) === "true"
    );

    const toggleAutoScroll = (enabled: boolean) => {
        localStorage.setItem(AUTO_SCROLL_KEY, String(enabled));
        setAutoScroll(enabled);
    };

    // Fresh props arrive after every save; the local copy must follow them.
    useEffect(() => setStudents(initialStudents), [initialStudents]);

    useEffect(() => {
        if (flash?.success) {
            toast.success(flash.success);
        }
        if (flash?.error) {
            toast.error(flash.error);
        }
    }, [flash]);

    const draftOf = (student: Student): Draft => changes[student.id] ?? savedDraft(student);

    const changedIds = useMemo(
        () =>
            students
                .filter((student) => {
                    const change = changes[student.id];
                    const saved = savedDraft(student);
                    return change && (change.status !== saved.status || change.reason !== saved.reason);
                })
                .map((student) => student.id),
        [changes, students]
    );
    const hasChanges = changedIds.length > 0;

    useEffect(() => {
        if (!hasChanges) {
            return;
        }

        const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", onUnload);

        const stopListening = router.on("before", (event) => {
            const { url, method } = event.detail.visit;
            if (method === "get" && url.pathname !== window.location.pathname) {
                setLeavingTo(url.href);
                return false;
            }
        });

        return () => {
            window.removeEventListener("beforeunload", onUnload);
            stopListening();
        };
    }, [hasChanges]);

    const change = (student: Student, next: Partial<Draft>) =>
        setChanges((current) => ({ ...current, [student.id]: { ...draftOf(student), ...next } }));

    /** A second click on the chosen status unpicks it, unless recitation already depends on it. */
    const changeStatus = (student: Student, status: AttendanceStatus | null) => {
        if (status !== null) {
            // Correcting a student who was already marked does not move the list.
            if (autoScroll && draftOf(student).status === null) {
                scrollPastRow(student.id);
            }
            change(student, { status });
            return;
        }
        if (student.memorization_rating || (student.repetitions ?? []).length > 0) {
            toast.error("لا يمكن إلغاء الحالة بعد تسجيل الحفظ أو التكرار. غيّر الحالة بدلًا من ذلك.");
            return;
        }
        change(student, { status: null, reason: "" });
    };

    const saveAll = () => {
        router.post(
            route("sessions.recordAttendanceBulk", session.id),
            {
                attendance: students.map((student) => {
                    const { status, reason } = draftOf(student);
                    return {
                        student_id: student.id,
                        status: status ?? "",
                        clear: status === null && student.attendance_status !== null,
                        hizb_id: student.hizb_id || null,
                        thoman_id: student.thoman_id || null,
                        reason: reason || null,
                    };
                }),
            },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setIsSaving(true),
                onSuccess: (page) => {
                    if (!(page.props as { flash?: { error?: string } }).flash?.error) {
                        setChanges({});
                    }
                },
                onFinish: () => setIsSaving(false),
            }
        );
    };

    const changeDirection = (student: Student) => {
        const direction = student.memorization_direction === "ascending" ? "descending" : "ascending";
        setStudents((current) =>
            current.map((item) => (item.id === student.id ? { ...item, memorization_direction: direction } : item))
        );
        router.put(
            route("students.direction", student.id),
            { direction },
            { preserveScroll: true, preserveState: true }
        );
    };

    const toggleOptional = (checked: boolean) => {
        setIsOptional(checked);
        router.put(
            route("sessions.toggleOptional", session.id),
            { is_optional: checked },
            { preserveScroll: true, preserveState: true }
        );
    };

    const closeRecording = () => setRecording(null);

    const recordedStudent = students.find((student) => student.id === recording?.studentId);
    const progressStudent = students.find((student) => student.id === progressId);

    const counts = ATTENDANCE_STATUSES.map((status) => ({
        status,
        count: students.filter((student) => draftOf(student).status === status).length,
    }));
    const marked = counts.reduce((total, { count }) => total + count, 0);

    const date = parseISO(session.session_date);
    const time = [session.start_time, session.end_time].filter(Boolean).join(" إلى ");

    return (
        <DashboardLayout user={auth.user}>
            <Head title={`تسجيل الحضور · الجلسة ${session.id}`} />
            <PageHeader
                title={`تسجيل الحضور · الجلسة ${session.id}`}
                breadcrumbs={[
                    { label: "البرامج", href: route("programs.index") },
                    { label: program.name, href: route("programs.show", program.id) },
                ]}
                description={[
                    format(date, "EEEE dd/MM/yyyy", { locale: arDZ }),
                    time,
                    program.group_name && `فوج ${program.group_name}`,
                ]
                    .filter(Boolean)
                    .join(" · ")}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href={route("programs.show", program.id)}>
                                <ArrowRight className="h-4 w-4" />
                                العودة إلى البرنامج
                            </Link>
                        </Button>
                        <Button onClick={saveAll} disabled={!hasChanges || isSaving}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                            حفظ التغييرات
                        </Button>
                    </>
                }
            />

            <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-xl bg-subtle px-5 py-4">
                <div className="flex min-w-0 flex-1 basis-72 flex-col gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span className="font-semibold">
                            سُجّل {marked} من {students.length}
                        </span>
                        <span className="text-body-sm text-fg-muted">
                            {counts.map(({ status, count }) => `${count} ${ATTENDANCE[status].short}`).join(" · ")}
                        </span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-border">
                        <div
                            className="h-full rounded-full bg-progress-hifdh transition-[width] duration-slow"
                            style={{ width: `${students.length > 0 ? (marked / students.length) * 100 : 0}%` }}
                        />
                    </div>
                </div>
                {program.can_manage && (
                    <label className="flex cursor-pointer items-center gap-4">
                        <span>
                            <span className="block text-sm font-semibold">حصة اختيارية</span>
                            <span className="block text-body-xs text-fg-muted">لا تخصم من الرصيد</span>
                        </span>
                        <Switch checked={isOptional} onCheckedChange={toggleOptional} />
                    </label>
                )}
                <label className="flex cursor-pointer items-center gap-4">
                    <span>
                        <span className="block text-sm font-semibold">تمرير تلقائي</span>
                        <span className="block text-body-xs text-fg-muted">ينتقل إلى الطالب التالي بعد تسجيل الحالة</span>
                    </span>
                    <Switch checked={autoScroll} onCheckedChange={toggleAutoScroll} />
                </label>
            </section>

            {hasChanges && (
                <Banner
                    tone="warning"
                    title={changedIds.length === 1 ? "تغيير واحد غير محفوظ" : `${changedIds.length} تغييرات غير محفوظة`}
                    action={
                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={() => setChanges({})} disabled={isSaving}>
                                تجاهل
                            </Button>
                            <Button onClick={saveAll} disabled={isSaving}>
                                حفظ التغييرات
                            </Button>
                        </div>
                    }
                />
            )}

            {students.length === 0 ? (
                <EmptyState
                    icon={Users}
                    title="لا طلاب في هذه الحصة"
                    description="يظهر هنا طلاب فئة البرنامج في ناديه. أضف طالبًا إلى الفئة أو غيّر الفوج."
                />
            ) : (
                <div className="overflow-hidden rounded-xl border">
                    {/* On phones every row becomes a card: name, status, then what was recorded. */}
                    <Table className="max-md:block max-md:[&_td]:block max-md:[&_td]:w-full max-md:[&_td]:min-w-0 max-md:[&_td]:p-0 max-md:[&_tbody]:block max-md:[&_thead]:hidden max-md:[&_tr]:flex max-md:[&_tr]:flex-col max-md:[&_tr]:gap-3 max-md:[&_tr]:p-3">
                        <TableHeader>
                            <TableRow>
                                <TableHead>الطالب</TableHead>
                                <TableHead>الحالة</TableHead>
                                <TableHead>التلاوة أو السبب</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {students.map((student) => {
                                const draft = draftOf(student);
                                const name = `${student.first_name} ${student.last_name}`;
                                return (
                                    <TableRow key={student.id} data-student-row={student.id}>
                                        <TableCell>
                                            <button
                                                type="button"
                                                onClick={() => setProgressId(student.id)}
                                                className="group flex items-center gap-3 rounded-md text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <Avatar
                                                    user={{ name: student.first_name, last_name: student.last_name }}
                                                    size="md"
                                                />
                                                <span className="whitespace-nowrap">
                                                    <span className="block text-sm font-semibold group-hover:underline">
                                                        {name}
                                                    </span>
                                                    <span className="block text-body-xs text-fg-muted">
                                                        الحفظ{" "}
                                                        {memorizedHizbs(
                                                            student.last_hizb_ascending,
                                                            student.last_hizb_descending
                                                        )}
                                                        /60 · التكرار {student.tested_hizbs?.length ?? 0}/60
                                                    </span>
                                                </span>
                                            </button>
                                        </TableCell>
                                        <TableCell>
                                            <AttendancePicker
                                                label={`حالة ${name}`}
                                                value={draft.status}
                                                onValueChange={(status) => changeStatus(student, status)}
                                            />
                                        </TableCell>
                                        <TableCell className="w-full min-w-80">
                                            {draft.status === null && (
                                                <span className="text-body-sm text-fg-muted">لم تُسجَّل الحالة بعد</span>
                                            )}
                                            {canRecord(draft.status) && (
                                                <Recitation
                                                    student={student}
                                                    ahzab={ahzab}
                                                    athman={athman}
                                                    onRecord={(tab) => setRecording({ studentId: student.id, tab })}
                                                />
                                            )}
                                            {draft.status !== null && !canRecord(draft.status) && (
                                                <Input
                                                    value={draft.reason}
                                                    maxLength={255}
                                                    aria-label={`سبب حالة ${name}`}
                                                    placeholder={
                                                        draft.status === "kicked"
                                                            ? "سبب الطرد"
                                                            : "السبب (اختياري): مرض، سفر..."
                                                    }
                                                    onChange={(event) =>
                                                        change(student, { reason: event.target.value })
                                                    }
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            )}

            {progressStudent && (
                <StudentProgressModal
                    open
                    onOpenChange={(open) => !open && setProgressId(null)}
                    student={progressStudent}
                    onChangeDirection={() => changeDirection(progressStudent)}
                    {...(canRecord(draftOf(progressStudent).status) && {
                        onAddMemorization: () => {
                            setProgressId(null);
                            setRecording({ studentId: progressStudent.id, tab: "memorization" });
                        },
                        onAddRepetition: () => {
                            setProgressId(null);
                            setRecording({ studentId: progressStudent.id, tab: "repetitions" });
                        },
                    })}
                />
            )}

            {recording && recordedStudent && (
                <StudentSessionModal
                    open
                    onOpenChange={(open) => !open && closeRecording()}
                    defaultTab={recording.tab}
                    sessionId={session.id}
                    student={{
                        id: recordedStudent.id,
                        first_name: recordedStudent.first_name,
                        last_name: recordedStudent.last_name,
                        attendance_status: recordedStudent.attendance_status ?? "present",
                        hizb_id: recordedStudent.hizb_id ?? null,
                        thoman_id: recordedStudent.thoman_id ?? null,
                        memorization_rating: recordedStudent.memorization_rating ?? null,
                        memorization_remark: recordedStudent.memorization_remark ?? null,
                        last_hizb_ascending: recordedStudent.last_hizb_ascending ?? null,
                        last_hizb_descending: recordedStudent.last_hizb_descending ?? null,
                        repetitions: recordedStudent.repetitions ?? [],
                    }}
                    ahzab={ahzab}
                    athman={athman}
                    attendees={attendees}
                    currentUser={{ id: auth.user.id, name: auth.user.name }}
                    onSaved={closeRecording}
                />
            )}

            <ConfirmDialog
                open={leavingTo !== null}
                onOpenChange={(open) => !open && setLeavingTo(null)}
                title="الخروج دون حفظ؟"
                description="غيّرت حالات لم تُحفظ بعد. إن خرجت الآن فلن تُحفظ."
                confirmLabel="خروج دون حفظ"
                destructive
                onConfirm={() => leavingTo && window.location.assign(leavingTo)}
            />
        </DashboardLayout>
    );
}

/**
 * Colour of the dot for all the repetition sections of a session: green only when every rated section is
 * good, red only when every one is bad, orange for anything mixed.
 */
function repetitionTone(sections: IncomingRepetitionSection[]): string {
    const ratings = sections.map((section) => section.overall_rating).filter((rating) => rating !== null);

    if (ratings.length > 0 && ratings.every((rating) => rating === "good" || rating === "great")) {
        return "bg-success";
    }
    if (ratings.length > 0 && ratings.every((rating) => rating === "bad" || rating === "not_memorized")) {
        return "bg-danger";
    }
    return "bg-warning";
}

function Recitation({
    student,
    ahzab,
    athman,
    onRecord,
}: {
    student: Student;
    ahzab: HizbOption[];
    athman: ThomanOption[];
    onRecord: (tab: RecordTab) => void;
}) {
    const sections = student.repetitions ?? [];
    const rating = student.memorization_rating;
    const hizb = ahzab.find((item) => item.id === student.hizb_id);
    const thoman = athman.find((item) => item.id === student.thoman_id);

    return (
        <div className="flex flex-wrap gap-2">
            {rating ? (
                <Recorded icon={BookOpen} label="الحفظ" onEdit={() => onRecord("memorization")}>
                    {[
                        hizb && `الحزب ${hizb.number}${thoman ? `، الثمن ${thoman.number}` : ""}`,
                        <span key="rating" className={RATING[rating].text}>
                            {RATING[rating].label}
                        </span>,
                    ]}
                </Recorded>
            ) : (
                <Button variant="outline" onClick={() => onRecord("memorization")}>
                    <BookOpen className="h-4 w-4" strokeWidth={1.75} />
                    الحفظ
                </Button>
            )}
            {sections.length > 0 ? (
                <Recorded
                    icon={Repeat}
                    label="التكرار"
                    dot={repetitionTone(sections)}
                    onEdit={() => onRecord("repetitions")}
                >
                    {[
                        `الحزب ${sections.map((section) => section.hizb_number).join("، ")}`,
                        `${sections.reduce((total, section) => total + section.thumns.length, 0)} أثمان`,
                    ]}
                </Recorded>
            ) : (
                <Button variant="outline" onClick={() => onRecord("repetitions")}>
                    <Repeat className="h-4 w-4" strokeWidth={1.75} />
                    التكرار
                </Button>
            )}
        </div>
    );
}

/** Grey pill with what was recorded. The whole pill opens the form again. */
function Recorded({
    icon: Icon,
    label,
    dot,
    onEdit,
    children,
}: {
    icon: LucideIcon;
    label: string;
    dot?: string;
    onEdit: () => void;
    children: React.ReactNode[];
}) {
    const parts = children.filter(Boolean);

    return (
        <button
            type="button"
            onClick={onEdit}
            title={`تعديل ${label}`}
            className="flex min-h-11 flex-1 items-center gap-2 rounded-lg bg-subtle px-3 py-2 text-start text-body-sm transition-colors hover:bg-subtle-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
            <Icon className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={1.75} aria-hidden />
            <span className="min-w-0 flex-1 whitespace-nowrap">
                <span className="text-fg-muted">{label}: </span>
                {parts.map((part, index) => (
                    <span key={index} className="font-medium">
                        {index > 0 && " · "}
                        {part}
                    </span>
                ))}
            </span>
            {dot && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dot)} />}
            <Pencil className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={1.75} aria-hidden />
        </button>
    );
}
