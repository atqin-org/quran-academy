import { useState } from "react";
import { Head, router } from "@inertiajs/react";
import { Layers, Loader2, Merge, Plus, UserRoundX, Users, UsersRound } from "lucide-react";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import StatCard from "@/Components/shared/StatCard";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";
import { useFlashToast } from "@/lib/useFlashToast";
import GroupBoard from "./Components/GroupBoard";
import MergeDialog from "./Components/MergeDialog";
import type { Group, Student } from "./Components/types";

type ManageProps = PageProps<{
    club: { id: number; name: string };
    category: { id: number; name: string; display_name: string };
    groups: Group[];
    ungroupedStudents: Student[];
    /** False for a user limited to some groups of the category. */
    canManageClass: boolean;
}>;

export default function Manage({ auth, club, category, groups, ungroupedStudents, canManageClass }: ManageProps) {
    useFlashToast();
    const [mergeOpen, setMergeOpen] = useState(false);
    const [creating, setCreating] = useState(false);
    const total = groups.reduce((sum, group) => sum + group.students_count, 0) + ungroupedStudents.length;

    const create = () =>
        router.post(
            route("groups.store"),
            { club_id: club.id, category_id: category.id },
            { preserveScroll: true, onStart: () => setCreating(true), onFinish: () => setCreating(false) }
        );

    return (
        <DashboardLayout user={auth.user}>
            <Head title={`إدارة الأفواج - ${club.name} - ${category.display_name}`} />
            <PageHeader
                title={`أفواج ${category.display_name}`}
                description={`${club.name} · السعة والتوزيع`}
                breadcrumbs={[
                    { label: "النوادي", href: route("clubs.index") },
                    { label: club.name, href: route("groups.clubGroups", { club: club.id, category: category.id }) },
                ]}
                actions={
                    canManageClass && (
                        <>
                            {groups.length >= 2 && (
                                <Button variant="outline" onClick={() => setMergeOpen(true)}>
                                    <Merge className="h-4 w-4" />
                                    دمج أفواج
                                </Button>
                            )}
                            <Button onClick={create} disabled={creating}>
                                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                                إنشاء فوج جديد
                            </Button>
                        </>
                    )
                }
            />

            <div className="grid grid-cols-3 gap-3">
                <StatCard label="عدد الأفواج" value={groups.length} icon={Layers} accent="info" />
                <StatCard label="إجمالي الطلاب" value={total} icon={Users} accent="success" />
                <StatCard label="بدون فوج" value={ungroupedStudents.length} icon={UserRoundX} accent="warning" />
            </div>

            {groups.length === 0 && ungroupedStudents.length === 0 ? (
                <EmptyState
                    icon={UsersRound}
                    title="لا طلاب في هذه الفئة بعد"
                    description="سجّل طلابًا في الفئة ثم وزّعهم على أفواج."
                    className="rounded-xl border"
                />
            ) : (
                <GroupBoard groups={groups} ungrouped={ungroupedStudents} withCapacity canManage={canManageClass} />
            )}

            <MergeDialog open={mergeOpen} onOpenChange={setMergeOpen} groups={groups} />
        </DashboardLayout>
    );
}
