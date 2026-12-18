import { ReactNode, useMemo, useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import { Building2, MoreHorizontal, Pencil, Plus, RotateCcw, SlidersHorizontal, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import Chip from "@/Components/shared/Chip";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import SearchInput from "@/Components/shared/SearchInput";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/Components/ui/popover";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { roleLabel } from "@/lib/domain";
import { PageProps } from "@/types";
import { useFlashToast } from "@/lib/useFlashToast";

interface Club {
    id: number;
    name: string;
    location: string;
    students_count: number;
    users_count: number;
    users_by_role?: Record<string, number>;
    students_by_category?: Record<string, number>;
    deleted_at: string | null;
}

type ClubsProps = PageProps<{ clubs: Club[] }>;
type StatusFilter = "all" | "active" | "deleted";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "الكل" },
    { value: "active", label: "نشط" },
    { value: "deleted", label: "محذوف" },
];

export default function Index({ auth, clubs }: ClubsProps) {
    useFlashToast();
    const [status, setStatus] = useState<StatusFilter>("all");
    const [search, setSearch] = useState("");

    const visible = useMemo(() => {
        const query = search.trim().toLowerCase();
        return clubs.filter(
            (club) =>
                (status === "all" || (status === "deleted") === Boolean(club.deleted_at)) &&
                (club.name.toLowerCase().includes(query) || club.location.toLowerCase().includes(query))
        );
    }, [clubs, status, search]);

    const total = (key: "students_count" | "users_count") => clubs.reduce((sum, club) => sum + club[key], 0);

    return (
        <DashboardLayout user={auth.user}>
            <Head title="النوادي" />
            <PageHeader
                title="النوادي"
                description={`${clubs.length} نوادٍ · ${total("students_count")} طالبًا`}
                actions={
                    <Button asChild>
                        <Link href={route("clubs.create")}>
                            <Plus className="h-4 w-4" />
                            نادي جديد
                        </Link>
                    </Button>
                }
            />

            <div className="flex flex-wrap items-center gap-2">
                <SearchInput value={search} onValueChange={setSearch} placeholder="ابحث بالاسم أو الموقع" />
                {STATUS_FILTERS.map((filter) => (
                    <Chip
                        key={filter.value}
                        className="h-11"
                        active={status === filter.value}
                        onClick={() => setStatus(filter.value)}
                    >
                        {filter.label}
                    </Chip>
                ))}
            </div>

            <div className="overflow-hidden rounded-xl border">
                {visible.length === 0 ? (
                    <EmptyState
                        icon={Building2}
                        title="لا توجد نوادٍ بهذا البحث"
                        description="غيّر البحث أو الحالة لعرض نوادٍ أخرى."
                        action={
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setSearch("");
                                    setStatus("all");
                                }}
                            >
                                عرض كل النوادي
                            </Button>
                        }
                    />
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>النادي</TableHead>
                                <TableHead>الطلاب</TableHead>
                                <TableHead>الموظفون</TableHead>
                                <TableHead>الحالة</TableHead>
                                <TableHead className="w-16">
                                    <span className="sr-only">الإجراءات</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {visible.map((club) => (
                                <TableRow key={club.id}>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-secondary">
                                                <Building2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                                            </span>
                                            <div>
                                                <div className="whitespace-nowrap font-semibold">{club.name}</div>
                                                <div className="text-body-xs text-fg-muted">{club.location}</div>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Breakdown
                                            count={club.students_count}
                                            title="الطلاب حسب الفئة"
                                            empty="لا يوجد طلاب"
                                            rows={Object.entries(club.students_by_category ?? {})}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Breakdown
                                            count={club.users_count}
                                            title="الموظفون حسب الدور"
                                            empty="لا يوجد موظفون"
                                            rows={Object.entries(club.users_by_role ?? {}).map(([role, count]) => [
                                                roleLabel(role),
                                                count,
                                            ])}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Badge dot variant={club.deleted_at ? "destructive" : "success"}>
                                            {club.deleted_at ? "محذوف" : "نشط"}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <ClubActions club={club} />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </div>
            <p className="text-center text-body-xs text-fg-muted">
                عرض {visible.length} من {clubs.length}
            </p>
        </DashboardLayout>
    );
}

/** A count that opens its details. */
function Breakdown({
    count,
    title,
    empty,
    rows,
}: {
    count: number;
    title: string;
    empty: string;
    rows: [ReactNode, number][];
}) {
    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className="-ms-3 font-display text-num-sm font-medium"
                    aria-label={`${title}: ${count}`}
                >
                    {count}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64" align="start">
                <p className="mb-2 text-sm font-semibold">{title}</p>
                {rows.length === 0 ? (
                    <p className="text-body-sm text-fg-muted">{empty}</p>
                ) : (
                    <dl className="flex flex-col gap-1.5 text-body-sm">
                        {rows.map(([label, value], index) => (
                            <div key={index} className="flex justify-between gap-4">
                                <dt className="text-fg-muted">{label}</dt>
                                <dd className="font-medium">{value}</dd>
                            </div>
                        ))}
                    </dl>
                )}
            </PopoverContent>
        </Popover>
    );
}

function ClubActions({ club }: { club: Club }) {
    const [confirming, setConfirming] = useState<"delete" | "restore" | null>(null);
    const [processing, setProcessing] = useState(false);

    const options = {
        preserveState: false,
        onStart: () => setProcessing(true),
        onFinish: () => setProcessing(false),
    };

    const askDelete = () => {
        if (club.students_count > 0) {
            toast.error("لا يمكن حذف النادي لأنه يحتوي على طلاب");
            return;
        }
        setConfirming("delete");
    };

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`إجراءات ${club.name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                        <Link href={route("clubs.edit", club.id)}>
                            <Pencil className="h-4 w-4 text-fg-muted" />
                            تعديل
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link href={route("clubs.sessions-config.edit", club.id)}>
                            <SlidersHorizontal className="h-4 w-4 text-fg-muted" />
                            إعدادات الفئات
                        </Link>
                    </DropdownMenuItem>
                    {!club.deleted_at && (
                        <DropdownMenuItem asChild>
                            <Link href={route("groups.clubGroups", { club: club.id })}>
                                <UsersRound className="h-4 w-4 text-fg-muted" />
                                إدارة الأفواج
                            </Link>
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    {club.deleted_at ? (
                        <DropdownMenuItem onSelect={() => setConfirming("restore")}>
                            <RotateCcw className="h-4 w-4 text-fg-muted" />
                            استعادة
                        </DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem
                            onSelect={askDelete}
                            className={
                                club.students_count > 0
                                    ? "text-disabled-foreground focus:text-disabled-foreground"
                                    : "text-danger-fg focus:text-danger-fg"
                            }
                        >
                            <Trash2 className="h-4 w-4" />
                            حذف
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            <ConfirmDialog
                open={confirming === "restore"}
                onOpenChange={() => setConfirming(null)}
                title={`استعادة نادي ${club.name}؟`}
                description="يعود النادي إلى القائمة بحالة نشط."
                confirmLabel="استعادة"
                onConfirm={() => router.post(route("clubs.restore", club.id), {}, options)}
                processing={processing}
            />
            <ConfirmDialog
                open={confirming === "delete"}
                onOpenChange={() => setConfirming(null)}
                title={`حذف نادي ${club.name}؟`}
                description="يمكنك استعادته لاحقًا من قائمة النوادي المحذوفة."
                confirmLabel="حذف"
                onConfirm={() => router.delete(route("clubs.destroy", club.id), options)}
                processing={processing}
                destructive
            />
        </>
    );
}
