import { useEffect, useState } from "react";
import { router } from "@inertiajs/react";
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
import GroupSelect from "./GroupSelect";
import type { Group } from "./types";

interface MergeDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    groups: Group[];
}

export default function MergeDialog({ open, onOpenChange, groups }: MergeDialogProps) {
    const [source, setSource] = useState("");
    const [target, setTarget] = useState("");
    const [processing, setProcessing] = useState(false);
    /** A class cannot have a single group, so merging two removes both. */
    const removesBoth = groups.length === 2;

    useEffect(() => {
        if (open) {
            setSource("");
            setTarget("");
        }
    }, [open]);

    const merge = () =>
        router.post(
            route("groups.merge"),
            { source_group_id: Number(source), target_group_id: Number(target) },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => onOpenChange(false),
            }
        );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>دمج الأفواج</DialogTitle>
                    <DialogDescription>
                        {removesBoth
                            ? "سيُحذف الفوجان ويصبح جميع الطلاب بدون فوج."
                            : "يُنقل طلاب الفوج المصدر إلى الفوج الهدف ثم يُحذف الفوج المصدر."}
                    </DialogDescription>
                </DialogHeader>
                {removesBoth && (
                    <Banner tone="warning" title="لديك فوجان فقط">
                        لا يمكن وجود فوج واحد، لذلك يؤدي دمجهما إلى حذفهما معًا.
                    </Banner>
                )}
                <GroupSelect
                    id="merge_source"
                    label="الفوج المصدر (سيُحذف)"
                    groups={groups.filter((group) => String(group.id) !== target)}
                    value={source}
                    onValueChange={setSource}
                />
                <GroupSelect
                    id="merge_target"
                    label={removesBoth ? "الفوج الهدف (سيُحذف أيضًا)" : "الفوج الهدف"}
                    groups={groups.filter((group) => String(group.id) !== source)}
                    value={target}
                    onValueChange={setTarget}
                />
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={processing}>
                        إلغاء
                    </Button>
                    <Button
                        variant={removesBoth ? "destructive" : "default"}
                        onClick={merge}
                        disabled={!source || !target || processing}
                    >
                        {removesBoth ? "حذف الفوجين" : "دمج"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
