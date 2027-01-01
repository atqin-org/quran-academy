import { useMemo, useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import { Eye, Layers, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import EmptyState from "@/Components/shared/EmptyState";
import FilterMenu from "@/Components/shared/FilterMenu";
import LinkPagination, { type PageLink } from "@/Components/shared/LinkPagination";
import PageHeader from "@/Components/shared/PageHeader";
import SearchInput from "@/Components/shared/SearchInput";
import { Button } from "@/Components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { TUser } from "@/types";
import { useFlashToast } from "@/lib/useFlashToast";

interface Named {
    id: number;
    name: string;
}

interface Program {
    id: number;
    name: string;
    subject: Named | null;
    club: Named | null;
    category: Named | null;
    start_date: string;
    end_date: string;
    /** False for a user limited to some groups when the program is for the whole category. */
    can_manage: boolean;
}

interface ProgramsProps {
    auth: { user: TUser };
    programs: { data: Program[]; links: PageLink[]; total: number };
}

/** The distinct values of one relation among the listed programs. */
function optionsOf(programs: Program[], key: "subject" | "club") {
    const names = new Map(programs.filter((program) => program[key]).map((program) => [program[key]!.id, program[key]!.name]));
    return Array.from(names, ([id, name]) => ({ value: String(id), label: name }));
}

export default function Index({ auth, programs }: ProgramsProps) {
    useFlashToast();
    const [search, setSearch] = useState("");
    const [subjects, setSubjects] = useState<string[]>([]);
    const [clubs, setClubs] = useState<string[]>([]);
    const [toDelete, setToDelete] = useState<Program | null>(null);
    const [deleting, setDeleting] = useState(false);

    const visible = useMemo(() => {
        const query = search.trim().toLowerCase();
        return programs.data.filter(
            (program) =>
                [program.name, program.subject?.name, program.club?.name].some((value) =>
                    value?.toLowerCase().includes(query)
                ) &&
                (subjects.length === 0 || subjects.includes(String(program.subject?.id))) &&
                (clubs.length === 0 || clubs.includes(String(program.club?.id)))
        );
    }, [programs.data, search, subjects, clubs]);

    const filtering = search !== "" || subjects.length > 0 || clubs.length > 0;

    const clearFilters = () => {
        setSearch("");
        setSubjects([]);
        setClubs([]);
    };

    const destroy = () => {
        if (!toDelete) {
            return;
        }
        router.delete(route("programs.destroy", toDelete.id), {
            onStart: () => setDeleting(true),
            onSuccess: () => setToDelete(null),
            onFinish: () => setDeleting(false),
        });
    };

    return (
        <DashboardLayout user={auth.user}>
            <Head title="البرامج" />
            <PageHeader
                title="البرامج"
                description={`${programs.total} برنامجًا`}
                actions={
                    <Button asChild>
                        <Link href={route("programs.create")}>
                            <Plus className="h-4 w-4" />
                            برنامج جديد
                        </Link>
                    </Button>
                }
            />

            <div className="flex flex-wrap items-center gap-2">
                <SearchInput value={search} onValueChange={setSearch} placeholder="ابحث باسم البرنامج" />
                <FilterMenu
                    label="المادة"
                    options={optionsOf(programs.data, "subject")}
                    selected={subjects}
                    onChange={setSubjects}
                />
                <FilterMenu
                    label="النادي"
                    options={optionsOf(programs.data, "club")}
                    selected={clubs}
                    onChange={setClubs}
                />
            </div>

            <div className="overflow-hidden rounded-xl border">
                {visible.length === 0 ? (
                    <EmptyState
                        icon={Layers}
                        title={filtering ? "لا توجد برامج بهذه المرشّحات" : "لا توجد برامج بعد"}
                        description={filtering ? "غيّر البحث أو امسح المرشّحات." : "أنشئ برنامجًا لتظهر حصصه هنا."}
                        action={
                            filtering && (
                                <Button variant="outline" onClick={clearFilters}>
                                    مسح المرشّحات
                                </Button>
                            )
                        }
                    />
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>البرنامج</TableHead>
                                <TableHead>المادة</TableHead>
                                <TableHead>الفئة</TableHead>
                                <TableHead>المدة</TableHead>
                                <TableHead className="w-16">
                                    <span className="sr-only">الإجراءات</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {visible.map((program) => (
                                <TableRow key={program.id}>
                                    <TableCell className="min-w-56">
                                        <Link
                                            href={route("programs.show", program.id)}
                                            className="font-semibold hover:underline"
                                        >
                                            {program.name}
                                        </Link>
                                        <div className="text-body-xs text-fg-muted">
                                            {program.club?.name} · رقم {program.id}
                                        </div>
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap">{program.subject?.name}</TableCell>
                                    <TableCell className="whitespace-nowrap">{program.category?.name}</TableCell>
                                    <TableCell className="whitespace-nowrap text-fg-secondary">
                                        {program.start_date} إلى {program.end_date}
                                    </TableCell>
                                    <TableCell>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-9"
                                                    aria-label={`إجراءات ${program.name}`}
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem asChild>
                                                    <Link href={route("programs.show", program.id)}>
                                                        <Eye className="h-4 w-4 text-fg-muted" />
                                                        عرض التفاصيل
                                                    </Link>
                                                </DropdownMenuItem>
                                                {program.can_manage && (
                                                    <>
                                                        <DropdownMenuItem asChild>
                                                            <Link href={route("programs.edit", program.id)}>
                                                                <Pencil className="h-4 w-4 text-fg-muted" />
                                                                تعديل
                                                            </Link>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            className="text-danger-fg focus:text-danger-fg"
                                                            onSelect={() => setToDelete(program)}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                            حذف
                                                        </DropdownMenuItem>
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
                <LinkPagination links={programs.links} />
                <span className="text-body-xs text-fg-muted">
                    عرض {programs.data.length} من {programs.total}
                </span>
            </div>

            <ConfirmDialog
                open={toDelete !== null}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={`حذف برنامج «${toDelete?.name ?? ""}»؟`}
                description="سيتم حذف البرنامج وجميع الحصص المرتبطة به. لا يمكن التراجع عن هذا الإجراء."
                confirmLabel="حذف البرنامج"
                onConfirm={destroy}
                processing={deleting}
                destructive
            />
        </DashboardLayout>
    );
}
