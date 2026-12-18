import { useState } from "react";
import { Link, router } from "@inertiajs/react";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { Archive, Eye, History, MoreHorizontal, Pencil, RotateCcw, Trash2, Wallet } from "lucide-react";
import Avatar from "@/Components/costume-cn/Avatar";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { BALANCE, balanceTone, money, sessionsLabel } from "@/lib/domain";
import { categoryLabel } from "./DataTable";
import MergeAndForceDeleteDialog from "./MergeAndForceDeleteDialog";
import StudentLogModal from "./StudentLogModal";
import ThomanCircle from "./ThomanCircle";

export type StudentDisplay = {
    id: number;
    name: string;
    age: number;
    club: string;
    category: string;
    category_gender?: "male" | "female" | null;
    gender: "male" | "female";
    subscription: number;
    sessions_credit: number;
    insurance_expire_at: string | null;
    subscription_expire_at: string | null;
    last_hizb_attendance: { hizb: { number: number } } | null;
    last_thoman_attendance: { thoman: { number: number } } | null;
};

const shortDate = (date: string) => format(new Date(date), "dd/MM/yyyy");

export const getColumns = (archived: boolean, isAdmin: boolean): ColumnDef<StudentDisplay>[] => [
    {
        id: "الاسم",
        enableHiding: false,
        header: "الاسم",
        cell: ({ row: { original: student } }) => {
            const [name, ...rest] = student.name.split(" ");
            return (
                <Link
                    href={route("students.show", student.id)}
                    className="group flex w-fit items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <Avatar user={{ name, last_name: rest.join(" ") }} size="md" />
                    <span className="whitespace-nowrap">
                        <span className="block text-sm font-semibold group-hover:underline">{student.name}</span>
                        <span className="block text-body-xs text-fg-muted">
                            {categoryLabel(student.category, student.category_gender)} · {student.age} سنة
                        </span>
                    </span>
                </Link>
            );
        },
    },
    { id: "العمر", header: "العمر", cell: ({ row }) => row.original.age },
    {
        id: "الجنس",
        header: "الجنس",
        cell: ({ row }) => (row.original.gender === "male" ? "ذكر" : "أنثى"),
    },
    {
        id: "الفئة",
        header: "الفئة",
        cell: ({ row: { original: student } }) => (
            <span className="whitespace-nowrap">{categoryLabel(student.category, student.category_gender)}</span>
        ),
    },
    {
        id: "الحزب",
        header: "الحزب",
        cell: ({ row: { original: student } }) => {
            const hizb = student.last_hizb_attendance?.hizb?.number;
            const thoman = student.last_thoman_attendance?.thoman?.number ?? 0;

            return hizb ? (
                <span className="flex items-center gap-2" title={`الحزب ${hizb} · الثمن ${thoman}`}>
                    <ThomanCircle value={thoman} />
                    <span className="font-display text-num-sm font-bold">{hizb}</span>
                </span>
            ) : (
                <span className="text-fg-muted">-</span>
            );
        },
    },
    {
        id: "النادي",
        header: "النادي",
        cell: ({ row }) => <span className="whitespace-nowrap text-fg-secondary">{row.original.club}</span>,
    },
    {
        id: "التأمين",
        header: "التأمين",
        cell: ({ row }) => {
            const date = row.original.insurance_expire_at;
            const valid = date !== null && new Date() <= new Date(date);

            return (
                <Badge dot={!valid} variant={valid ? "secondary" : "destructive"}>
                    {valid ? `ساري حتى ${shortDate(date)}` : date ? `منتهٍ منذ ${shortDate(date)}` : "غير مدفوع"}
                </Badge>
            );
        },
    },
    {
        id: "الرصيد",
        header: "الرصيد",
        cell: ({ row: { original: student } }) => {
            const tone = balanceTone(student.sessions_credit, student.subscription);
            const labels = {
                exempt: "معفى",
                owed: `مستحق ⁦${student.sessions_credit}⁩`,
                out: "نفد · 0",
                low: sessionsLabel(student.sessions_credit),
                healthy: sessionsLabel(student.sessions_credit),
            };

            return (
                <Badge dot={tone !== "healthy" && tone !== "exempt"} variant="secondary" className={BALANCE[tone].text}>
                    {labels[tone]}
                </Badge>
            );
        },
    },
    {
        id: "انتهاء الاشتراك",
        header: "انتهاء الاشتراك",
        cell: ({ row }) => {
            const date = row.original.subscription_expire_at;
            if (!date) {
                return <span className="text-fg-muted">-</span>;
            }
            const expired = new Date() > new Date(date);
            return (
                <Badge dot={expired} variant={expired ? "destructive" : "secondary"}>
                    {shortDate(date)}
                </Badge>
            );
        },
    },
    {
        id: "الاشتراك الشهري",
        header: "الاشتراك الشهري",
        cell: ({ row }) => <span className="whitespace-nowrap">{money(row.original.subscription)}</span>,
    },
    {
        id: "المزيد",
        enableHiding: false,
        header: () => <span className="sr-only">الإجراءات</span>,
        cell: ({ row: { original: student } }) => {
            if (!archived) {
                return <ActiveStudentActions student={student} isAdmin={isAdmin} />;
            }
            return isAdmin ? <ArchivedStudentActions student={student} /> : null;
        },
    },
];

function ActiveStudentActions({ student, isAdmin }: { student: StudentDisplay; isAdmin: boolean }) {
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [logOpen, setLogOpen] = useState(false);
    const [isArchiving, setIsArchiving] = useState(false);

    const archive = () =>
        router.delete(route("students.destroy", student.id), {
            preserveState: true,
            preserveScroll: true,
            onStart: () => setIsArchiving(true),
            onSuccess: () => setConfirmOpen(false),
            onFinish: () => setIsArchiving(false),
        });

    return (
        <div className="flex justify-end">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`إجراءات ${student.name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                        <Link href={route("students.show", student.id)}>
                            <Eye className="h-4 w-4" />
                            عرض الملف
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link href={route("students.edit", student.id)}>
                            <Pencil className="h-4 w-4" />
                            تعديل
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link href={route("students.payment.show", student.id)}>
                            <Wallet className="h-4 w-4" />
                            الدفع
                        </Link>
                    </DropdownMenuItem>
                    {isAdmin && (
                        <DropdownMenuItem onSelect={() => setLogOpen(true)}>
                            <History className="h-4 w-4" />
                            السجل
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        className="text-danger-fg focus:text-danger-fg"
                        onSelect={() => setConfirmOpen(true)}
                    >
                        <Archive className="h-4 w-4" />
                        أرشفة
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                title={`أرشفة ${student.name}؟`}
                description="ينتقل الطالب إلى الأرشيف، فيختفي من قوائم الحضور. يمكن استعادته لاحقًا برصيده وسجلاته."
                confirmLabel="أرشفة"
                onConfirm={archive}
                processing={isArchiving}
            />
            {isAdmin && (
                <StudentLogModal
                    studentId={student.id}
                    studentName={student.name}
                    open={logOpen}
                    onOpenChange={setLogOpen}
                />
            )}
        </div>
    );
}

function ArchivedStudentActions({ student }: { student: StudentDisplay }) {
    const [restoreOpen, setRestoreOpen] = useState(false);
    const [mergeOpen, setMergeOpen] = useState(false);
    const [logOpen, setLogOpen] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);

    const restore = () =>
        router.post(
            route("students.restore", student.id),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => setIsRestoring(true),
                onSuccess: () => setRestoreOpen(false),
                onFinish: () => setIsRestoring(false),
            }
        );

    return (
        <div className="flex items-center justify-end gap-1">
            <Button variant="outline" size="sm" onClick={() => setRestoreOpen(true)}>
                <RotateCcw className="h-4 w-4" />
                استعادة
            </Button>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`إجراءات ${student.name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setLogOpen(true)}>
                        <History className="h-4 w-4" />
                        السجل
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        className="text-danger-fg focus:text-danger-fg"
                        onSelect={() => setMergeOpen(true)}
                    >
                        <Trash2 className="h-4 w-4" />
                        حذف نهائي
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <ConfirmDialog
                open={restoreOpen}
                onOpenChange={setRestoreOpen}
                title={`استعادة ${student.name}؟`}
                description="يعود الطالب إلى قائمة ناديه بحضوره ورصيده كما كان."
                confirmLabel="استعادة"
                onConfirm={restore}
                processing={isRestoring}
            />
            <MergeAndForceDeleteDialog
                student={{ id: student.id, name: student.name }}
                open={mergeOpen}
                onOpenChange={setMergeOpen}
            />
            <StudentLogModal
                studentId={student.id}
                studentName={student.name}
                open={logOpen}
                onOpenChange={setLogOpen}
            />
        </div>
    );
}
