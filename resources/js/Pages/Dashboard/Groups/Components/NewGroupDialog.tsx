import { useEffect, useState } from "react";
import { router } from "@inertiajs/react";
import { Loader2 } from "lucide-react";
import Banner from "@/Components/shared/Banner";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import StudentChecklist from "./StudentChecklist";
import type { Group } from "./types";

interface NewGroupDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    clubId: number;
    categoryId: number;
    groups: Group[];
}

/** Picks the students of the new group out of the existing ones, leaving at least one in each. */
export default function NewGroupDialog({ open, onOpenChange, clubId, categoryId, groups }: NewGroupDialogProps) {
    const [selected, setSelected] = useState<number[]>([]);
    const [processing, setProcessing] = useState(false);
    const sources = groups.filter((group) => group.students_count > 1);

    useEffect(() => {
        if (open) {
            setSelected([]);
        }
    }, [open]);

    const toggle = (id: number) =>
        setSelected((previous) =>
            previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
        );

    const create = () =>
        router.post(
            route("groups.store"),
            { club_id: clubId, category_id: categoryId, student_ids: selected },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => onOpenChange(false),
            }
        );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>إنشاء فوج جديد</DialogTitle>
                    <DialogDescription>اختر الطلاب الذين يُنقلون إلى الفوج الجديد.</DialogDescription>
                </DialogHeader>
                {sources.length === 0 ? (
                    <Banner tone="warning" title="لا يوجد طلاب يمكن نقلهم">
                        يجب أن يكون في كل فوج أكثر من طالب واحد.
                    </Banner>
                ) : (
                    <>
                        <div className="scrollbar-wraper max-h-80 overflow-y-auto rounded-xl border p-2">
                            {sources.map((group) => (
                                <section key={group.id}>
                                    <h3 className="rounded-md bg-subtle px-3 py-1.5 font-sans text-body-sm font-medium">
                                        فوج {group.name}
                                    </h3>
                                    <StudentChecklist
                                        students={group.students}
                                        selected={selected}
                                        onToggle={toggle}
                                        keepOne
                                    />
                                </section>
                            ))}
                        </div>
                        <p className="text-body-sm text-fg-muted">حُدّد {selected.length} طالب للفوج الجديد.</p>
                    </>
                )}
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={processing}>
                        إلغاء
                    </Button>
                    <Button onClick={create} disabled={selected.length === 0 || processing}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        إنشاء الفوج
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
