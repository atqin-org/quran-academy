import { useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import { format, isValid, parse } from "date-fns";
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CircleX,
    ClipboardList,
    History,
    MoreHorizontal,
    Pencil,
    Plus,
} from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import DateTile from "@/Components/shared/DateTile";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import StatCard from "@/Components/shared/StatCard";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { TUser } from "@/types";
import { dayLabel, dayOf } from "./Components/days";
import SessionDialog from "./Components/SessionDialog";

interface ProgramSession {
    id: number;
    /** dd/MM/yyyy */
    session_date: string;
    start_time: string | null;
    end_time: string | null;
    status: "scheduled" | "completed" | "canceled";
    attendance_count: number;
    expected_count: number;
}

interface ShowProps {
    auth: { user: TUser };
    program: {
        id: number;
        name: string;
        subject_name: string;
        club_name: string;
        category_name: string;
        start_date: string | null;
        end_date: string | null;
        days_of_week: string[] | null;
        /** False for a user limited to some groups when the program is for the whole category. */
        can_manage: boolean;
        future_sessions: ProgramSession[];
        old_sessions: ProgramSession[];
    };
}

const STATUS = {
    scheduled: { label: "مجدولة", variant: "secondary" },
    completed: { label: "مكتملة", variant: "success" },
    canceled: { label: "ملغاة", variant: "destructive" },
} as const;

export default function Show({ auth, program }: ShowProps) {
    const [adding, setAdding] = useState(false);
    const days = (program.days_of_week ?? []).filter(Boolean).map(dayLabel);
    const completed = program.old_sessions.filter((session) => session.status === "completed").length;

    return (
        <DashboardLayout user={auth.user}>
            <Head title={program.name} />
            <PageHeader
                title={program.name}
                description={[program.subject_name, program.club_name, days.join("، ") || "لم يتم تحديد أيام"].join(" · ")}
                breadcrumbs={[{ label: "البرامج", href: route("programs.index") }]}
                actions={
                    program.can_manage && (
                        <>
                            <Button variant="outline" asChild>
                                <Link href={route("programs.edit", program.id)}>
                                    <Pencil className="h-4 w-4" />
                                    تعديل البرنامج
                                </Link>
                            </Button>
                            <Button onClick={() => setAdding(true)}>
                                <Plus className="h-4 w-4" />
                                إضافة حصة استثنائية
                            </Button>
                        </>
                    )
                }
            />

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="col-span-2 flex flex-col justify-center gap-1 rounded-xl bg-subtle p-4 lg:col-span-1">
                    <div className="text-sm font-semibold">{program.category_name}</div>
                    <div className="text-body-xs text-fg-muted">
                        {program.start_date} إلى {program.end_date} · رقم {program.id}
                    </div>
                </div>
                <StatCard
                    label="الحصص القادمة"
                    value={program.future_sessions.length}
                    icon={CalendarClock}
                    accent="info"
                />
                <StatCard label="الحصص المكتملة" value={completed} icon={CalendarCheck} accent="success" />
                <StatCard
                    label="الحصص الإجمالي"
                    icon={CalendarDays}
                    accent="warning"
                    value={program.future_sessions.length + program.old_sessions.length}
                    className="col-span-2 sm:col-span-1"
                />
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-2">
                <SessionList
                    title="الحصص القادمة"
                    sessions={program.future_sessions}
                    canManage={program.can_manage}
                    emptyIcon={CalendarDays}
                    emptyTitle="لا توجد حصص قادمة"
                    emptyText="أضف حصة استثنائية أو عدّل مدة البرنامج."
                />
                <SessionList
                    title="الحصص السابقة"
                    sessions={program.old_sessions}
                    canManage={program.can_manage}
                    emptyIcon={History}
                    emptyTitle="لا توجد حصص سابقة"
                    emptyText="تظهر هنا بعد مرور موعدها."
                />
            </div>

            <SessionDialog
                open={adding}
                onOpenChange={setAdding}
                title="إضافة حصة استثنائية"
                description="حصة إعادة جدولة أو حصة إضافية لهذا البرنامج."
                submitLabel="إنشاء الحصة"
                url={route("programs.sessions.store", program.id)}
                successMessage="تم إنشاء الحصة الاستثنائية بنجاح"
                errorMessage="حدث خطأ أثناء إنشاء الحصة"
            />
        </DashboardLayout>
    );
}

interface SessionListProps {
    title: string;
    sessions: ProgramSession[];
    canManage: boolean;
    emptyIcon: typeof CalendarDays;
    emptyTitle: string;
    emptyText: string;
}

function SessionList({ title, sessions, canManage, emptyIcon, emptyTitle, emptyText }: SessionListProps) {
    return (
        <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <h2 className="text-h4 font-bold">{title}</h2>
                <Badge variant="secondary">{sessions.length}</Badge>
            </div>
            {sessions.length === 0 ? (
                <EmptyState
                    icon={emptyIcon}
                    title={emptyTitle}
                    description={emptyText}
                    className="rounded-xl border py-8"
                />
            ) : (
                <ul className="flex flex-col gap-2">
                    {sessions.map((session) => (
                        <SessionRow key={session.id} session={session} canManage={canManage} />
                    ))}
                </ul>
            )}
        </section>
    );
}

function SessionRow({ session, canManage }: { session: ProgramSession; canManage: boolean }) {
    const [editing, setEditing] = useState(false);
    const [canceling, setCanceling] = useState(false);
    const [processing, setProcessing] = useState(false);

    const date = parse(session.session_date, "dd/MM/yyyy", new Date());
    const status = STATUS[session.status] ?? STATUS.scheduled;
    const isToday = isValid(date) && format(date, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd");
    const full = session.expected_count > 0 && session.attendance_count >= session.expected_count;
    const name = `الجلسة ${session.id}`;

    const cancel = () =>
        router.post(
            route("sessions.cancel", session.id),
            {},
            {
                preserveState: false,
                onStart: () => setProcessing(true),
                onSuccess: () => {
                    toast.success("تم إلغاء الحصة بنجاح");
                },
                onError: () => {
                    toast.error("حدث خطأ أثناء إلغاء الحصة");
                },
                onFinish: () => setProcessing(false),
            }
        );

    return (
        <li
            className={`flex items-center gap-1 rounded-xl border pe-2 transition-colors hover:bg-canvas dark:hover:bg-subtle ${
                isToday ? "border-border-strong bg-subtle" : ""
            }`}
        >
            <Link
                href={route("sessions.attendance", session.id)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <DateTile date={date} />
                <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{name}</span>
                        {isToday ? (
                            <Badge dot variant="success">
                                اليوم
                            </Badge>
                        ) : (
                            <Badge variant={status.variant}>{status.label}</Badge>
                        )}
                    </span>
                    <span className="block text-body-xs text-fg-muted">
                        {isValid(date) && `${dayOf(date).label} · `}
                        {session.start_time
                            ? `${session.start_time}${session.end_time ? ` إلى ${session.end_time}` : ""}`
                            : "دون وقت محدد"}
                    </span>
                </span>
                {session.expected_count > 0 && (
                    <span className="shrink-0 text-center">
                        <bdi dir="ltr" className="block font-display text-num-sm font-medium">
                            {session.attendance_count}/{session.expected_count}
                        </bdi>
                        <span className={`text-[11px] ${full ? "text-success-fg" : "text-fg-muted"}`}>
                            {full ? "اكتمل" : "مسجّل"}
                        </span>
                    </span>
                )}
            </Link>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`إجراءات ${name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                        <Link href={route("sessions.attendance", session.id)}>
                            <ClipboardList className="h-4 w-4 text-fg-muted" />
                            تسجيل الحضور
                        </Link>
                    </DropdownMenuItem>
                    {canManage && session.status !== "completed" && (
                        <>
                            <DropdownMenuItem onSelect={() => setEditing(true)}>
                                <Pencil className="h-4 w-4 text-fg-muted" />
                                تعديل التاريخ والوقت
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                className="text-danger-fg focus:text-danger-fg"
                                onSelect={() => setCanceling(true)}
                            >
                                <CircleX className="h-4 w-4" />
                                إلغاء الحصة
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            <SessionDialog
                open={editing}
                onOpenChange={setEditing}
                title="تعديل الحصة"
                description={name}
                submitLabel="حفظ التعديلات"
                url={route("sessions.update", session.id)}
                initial={{
                    date: isValid(date) ? date : undefined,
                    startTime: session.start_time ?? "",
                    endTime: session.end_time ?? "",
                }}
                successMessage="تم تحديث الحصة بنجاح"
                errorMessage="حدث خطأ أثناء تحديث الحصة"
            />
            <ConfirmDialog
                open={canceling}
                onOpenChange={setCanceling}
                title={`إلغاء ${name}؟`}
                description={`حصة يوم ${session.session_date}. تبقى في السجل بحالة «ملغاة».`}
                confirmLabel="إلغاء الحصة"
                onConfirm={cancel}
                processing={processing}
                destructive
            />
        </li>
    );
}
