import { useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import { Download, FolderOpen, Loader2, Merge, Plus, UsersRound } from "lucide-react";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { cn } from "@/lib/utils";
import { PageProps } from "@/types";
import { useFlashToast } from "@/lib/useFlashToast";
import AttendanceExportDialog from "./Components/AttendanceExportDialog";
import GroupBoard from "./Components/GroupBoard";
import MergeDialog from "./Components/MergeDialog";
import NewGroupDialog from "./Components/NewGroupDialog";
import type { Group, Student } from "./Components/types";

interface Category {
    id: number;
    name: string;
    display_name: string;
    students_count: number;
    groups_count: number;
}

type IndexProps = PageProps<{
    club: { id: number; name: string };
    categories: Category[];
    selectedCategory: Pick<Category, "id" | "name" | "display_name"> | null;
    groups: Group[];
    ungroupedStudents: Student[];
    canCreateGroup: boolean;
    /** False for a user limited to some groups of the category. */
    canManageClass: boolean;
    totalStudents: number;
}>;

export default function Index({
    auth,
    club,
    categories,
    selectedCategory,
    groups,
    ungroupedStudents,
    canCreateGroup,
    canManageClass,
    totalStudents,
}: IndexProps) {
    useFlashToast();
    const [mergeOpen, setMergeOpen] = useState(false);
    const [newGroupOpen, setNewGroupOpen] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [creating, setCreating] = useState(false);

    const create = () => {
        if (!selectedCategory) {
            return;
        }
        if (groups.length > 0) {
            setNewGroupOpen(true);
            return;
        }
        // The first time, the server makes two groups and splits the students.
        router.post(
            route("groups.store"),
            { club_id: club.id, category_id: selectedCategory.id },
            { preserveScroll: true, onStart: () => setCreating(true), onFinish: () => setCreating(false) }
        );
    };

    const createButton = (
        <Button
            onClick={create}
            disabled={creating || !canCreateGroup}
            title={canCreateGroup ? undefined : "يجب أن يكون هناك طلاب يمكن نقلهم"}
        >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            إنشاء فوج جديد
        </Button>
    );

    return (
        <DashboardLayout user={auth.user}>
            <Head title={`إدارة الأفواج - ${club.name}`} />
            <PageHeader
                title={`إدارة الأفواج · ${club.name}`}
                description="اختر فئة، ثم وزّع طلابها على أفواج"
                breadcrumbs={[{ label: "النوادي", href: route("clubs.index") }]}
                actions={
                    selectedCategory && (
                        <>
                            <Button variant="outline" onClick={() => setExportOpen(true)}>
                                <Download className="h-4 w-4" />
                                تصدير الحضور
                            </Button>
                            {canManageClass && groups.length >= 2 && (
                                <Button variant="outline" onClick={() => setMergeOpen(true)}>
                                    <Merge className="h-4 w-4" />
                                    دمج أفواج
                                </Button>
                            )}
                            {canManageClass && createButton}
                        </>
                    )
                }
            />

            <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
                <nav aria-label="الفئات" className="rounded-xl border p-2">
                    <h2 className="px-3 py-2 text-h5 font-bold">الفئات</h2>
                    {categories.length === 0 && (
                        <p className="px-3 py-6 text-center text-body-sm text-fg-muted">
                            لا توجد فئات بها طلاب في هذا النادي
                        </p>
                    )}
                    {categories.map((category) => {
                        const active = category.id === selectedCategory?.id;
                        return (
                            <Link
                                key={category.id}
                                href={route("groups.clubGroups", { club: club.id, category: category.id })}
                                preserveScroll
                                aria-current={active ? "page" : undefined}
                                className={cn(
                                    "flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    active ? "bg-subtle" : "text-fg-secondary hover:bg-canvas dark:hover:bg-subtle"
                                )}
                            >
                                {category.display_name}
                                <span className="shrink-0 text-body-xs font-normal text-fg-muted">
                                    {category.students_count} طالب
                                    {category.groups_count > 0 && ` · ${category.groups_count} فوج`}
                                </span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex min-w-0 flex-col gap-4">
                    {selectedCategory ? (
                        <>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-h4 font-bold">{selectedCategory.display_name}</h2>
                                <Badge variant="secondary">{totalStudents} طالب</Badge>
                                <Badge variant="secondary">{groups.length} فوج</Badge>
                            </div>
                            {groups.length === 0 && ungroupedStudents.length === 0 ? (
                                <EmptyState
                                    icon={UsersRound}
                                    title="لا توجد أفواج بعد"
                                    description="أنشئ فوجًا جديدًا لبدء تنظيم الطلاب."
                                    action={createButton}
                                    className="rounded-xl border"
                                />
                            ) : (
                                <GroupBoard
                                    key={selectedCategory.id}
                                    groups={groups}
                                    ungrouped={ungroupedStudents}
                                    canManage={canManageClass}
                                />
                            )}
                        </>
                    ) : (
                        <EmptyState
                            icon={FolderOpen}
                            title="اختر فئة من القائمة"
                            description="تظهر هنا أفواج الفئة وطلابها."
                            className="rounded-xl border"
                        />
                    )}
                </div>
            </div>

            {selectedCategory && (
                <>
                    <AttendanceExportDialog
                        open={exportOpen}
                        onOpenChange={setExportOpen}
                        club={club}
                        category={selectedCategory}
                        groups={groups}
                        ungroupedCount={ungroupedStudents.length}
                    />
                    <NewGroupDialog
                        open={newGroupOpen}
                        onOpenChange={setNewGroupOpen}
                        clubId={club.id}
                        categoryId={selectedCategory.id}
                        groups={groups}
                    />
                    <MergeDialog open={mergeOpen} onOpenChange={setMergeOpen} groups={groups} />
                </>
            )}
        </DashboardLayout>
    );
}
