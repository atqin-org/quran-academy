import { useState } from "react";
import { router } from "@inertiajs/react";
import Banner from "@/Components/shared/Banner";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import CapacityEditor from "./CapacityEditor";
import GroupCard from "./GroupCard";
import GroupSelect from "./GroupSelect";
import { type Group, isEmptiedBy, type Student } from "./types";

interface GroupBoardProps {
    groups: Group[];
    ungrouped: Student[];
    /** Show and edit each group's capacity. */
    withCapacity?: boolean;
    /** False for a user limited to some groups: they move students between them but cannot delete or resize. */
    canManage?: boolean;
}

/**
 * The groups side by side: tick students, then move them to another group.
 * The server never lets a transfer empty a group, so one student always stays.
 */
export default function GroupBoard({
    groups,
    ungrouped,
    withCapacity = false,
    canManage = true,
}: GroupBoardProps) {
    const [selected, setSelected] = useState<number[]>([]);
    const [transferOpen, setTransferOpen] = useState(false);
    const [target, setTarget] = useState("");
    const [toDelete, setToDelete] = useState<Group | null>(null);
    const [processing, setProcessing] = useState(false);

    const emptied = groups.find((group) => isEmptiedBy(group, selected));
    const busy = { onStart: () => setProcessing(true), onFinish: () => setProcessing(false) };

    const transfer = () =>
        router.post(
            route("groups.bulkTransfer"),
            { student_ids: selected, group_id: Number(target) },
            {
                preserveScroll: true,
                ...busy,
                onSuccess: () => {
                    setTransferOpen(false);
                    setSelected([]);
                },
            }
        );

    const destroy = () => {
        if (toDelete) {
            router.delete(route("groups.destroy", toDelete.id), {
                preserveScroll: true,
                ...busy,
                onSuccess: () => setToDelete(null),
            });
        }
    };

    return (
        <>
            {selected.length > 0 ? (
                <Banner
                    tone={emptied ? "warning" : "info"}
                    title={`حُدّد ${selected.length} طالب`}
                    className="sticky top-0 z-10"
                    action={
                        <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => setSelected([])}>
                                إلغاء التحديد
                            </Button>
                            <Button
                                size="sm"
                                disabled={!!emptied || groups.length === 0}
                                onClick={() => {
                                    setTarget("");
                                    setTransferOpen(true);
                                }}
                            >
                                نقل إلى...
                            </Button>
                        </div>
                    }
                >
                    {emptied && `لا يمكن نقل جميع طلاب فوج ${emptied.name}: يجب أن يبقى طالب واحد على الأقل.`}
                    {groups.length === 0 && canManage && "أنشئ فوجًا جديدًا أولًا."}
                </Banner>
            ) : (
                <Banner
                    title={
                        groups.length > 0
                            ? "حدّد الطلاب ثم «نقل إلى...» لوضعهم في فوج"
                            : canManage
                              ? "أنشئ فوجًا جديدًا لتوزيع الطلاب: يُقسمون أولًا على فوجين"
                              : "لا أفواج متاحة لك في هذه الفئة"
                    }
                />
            )}

            <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                {ungrouped.length > 0 && (
                    <GroupCard
                        title="بدون فوج"
                        students={ungrouped}
                        selected={selected}
                        onSelectedChange={setSelected}
                        emptyText="جميع الطلاب موزّعون على أفواج"
                        dashed
                    />
                )}
                {groups.map((group) => (
                    <GroupCard
                        key={group.id}
                        title={`فوج ${group.name}`}
                        students={group.students}
                        selected={selected}
                        onSelectedChange={setSelected}
                        keepOne
                        capacity={withCapacity ? group.capacity : null}
                        onDelete={canManage ? () => setToDelete(group) : undefined}
                        emptyText="لا يوجد طلاب في هذا الفوج"
                    >
                        {withCapacity && canManage && <CapacityEditor group={group} />}
                    </GroupCard>
                ))}
            </div>

            <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>نقل الطلاب</DialogTitle>
                        <DialogDescription>اختر الفوج الذي يُنقل إليه {selected.length} طالب.</DialogDescription>
                    </DialogHeader>
                    <GroupSelect
                        id="transfer_group"
                        label="الفوج"
                        groups={groups}
                        value={target}
                        onValueChange={setTarget}
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setTransferOpen(false)} disabled={processing}>
                            إلغاء
                        </Button>
                        <Button onClick={transfer} disabled={!target || processing}>
                            نقل
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={toDelete !== null}
                onOpenChange={(open) => !open && setToDelete(null)}
                title={`حذف فوج ${toDelete?.name ?? ""}؟`}
                description={
                    groups.length === 2
                        ? "سيُحذف الفوجان معًا ويصبح الطلاب بدون فوج، لأنه لا يمكن وجود فوج واحد."
                        : "يُحذف الفوج الفارغ نهائيًا."
                }
                confirmLabel="حذف"
                onConfirm={destroy}
                processing={processing}
                destructive
            />
        </>
    );
}
