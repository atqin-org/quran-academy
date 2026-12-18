import { useEffect, useState } from "react";
import { endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { Download } from "lucide-react";
import Banner from "@/Components/shared/Banner";
import Chip from "@/Components/shared/Chip";
import DatePicker from "@/Components/shared/DatePicker";
import Field from "@/Components/shared/Field";
import Segmented from "@/Components/shared/Segmented";
import { Button } from "@/Components/ui/button";
import { Checkbox } from "@/Components/ui/checkbox";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";

interface AttendanceExportDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    club: { id: number; name: string };
    category: { id: number; display_name: string };
    groups: { id: number; name: string }[];
    ungroupedCount: number;
}

const LAYOUTS = [
    { value: "per_group", label: "ورقة لكل فوج" },
    { value: "single", label: "ورقة واحدة" },
];

const SORTS = [
    { value: "name", label: "أبجديًا" },
    { value: "presence", label: "حسب الحضور" },
];

export default function AttendanceExportDialog({
    open,
    onOpenChange,
    club,
    category,
    groups,
    ungroupedCount,
}: AttendanceExportDialogProps) {
    const [from, setFrom] = useState<Date | undefined>(() => startOfMonth(new Date()));
    const [to, setTo] = useState<Date | undefined>(() => new Date());
    const [layout, setLayout] = useState("per_group");
    const [sort, setSort] = useState("name");
    const [groupIds, setGroupIds] = useState<number[]>([]);

    useEffect(() => {
        if (open) {
            setGroupIds(groups.map((group) => group.id));
        }
    }, [open, groups]);

    const hasGroups = groups.length > 0;
    const allGroups = groupIds.length === groups.length;
    const inverted = !!from && !!to && from > to;
    const canExport = !!from && !!to && !inverted && (!hasGroups || groupIds.length > 0);

    const toggleGroup = (id: number) =>
        setGroupIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

    const applyMonth = (monthsAgo: number) => {
        const month = subMonths(new Date(), monthsAgo);
        setFrom(startOfMonth(month));
        setTo(monthsAgo === 0 ? new Date() : endOfMonth(month));
    };

    const submit = () => {
        if (!from || !to || !canExport) {
            return;
        }
        window.open(
            route("groups.attendanceExport", {
                club: club.id,
                category: category.id,
                from: format(from, "yyyy-MM-dd"),
                to: format(to, "yyyy-MM-dd"),
                layout,
                sort,
                group_ids: hasGroups && !allGroups ? groupIds : undefined,
            }),
            "_new"
        );
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92svh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>تصدير سجل الحضور</DialogTitle>
                    <DialogDescription>
                        {club.name} · {category.display_name}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="من تاريخ" htmlFor="export_from">
                        <DatePicker id="export_from" value={from} onValueChange={setFrom} />
                    </Field>
                    <Field
                        label="إلى تاريخ"
                        htmlFor="export_to"
                        error={inverted ? "يجب أن يكون بعد تاريخ البداية" : null}
                    >
                        <DatePicker id="export_to" value={to} onValueChange={setTo} />
                    </Field>
                    <div className="flex gap-2 sm:col-span-2">
                        <Chip onClick={() => applyMonth(0)}>هذا الشهر</Chip>
                        <Chip onClick={() => applyMonth(1)}>الشهر الماضي</Chip>
                    </div>
                </div>

                <div className="flex flex-col gap-2">
                    <span className="text-body-sm font-medium">ترتيب الطلاب</span>
                    <Segmented label="ترتيب الطلاب" value={sort} onValueChange={setSort} options={SORTS} />
                    {sort === "presence" && (
                        <p className="text-body-xs text-fg-muted">الأكثر حضورًا أولًا، وعند التساوي أبجديًا.</p>
                    )}
                </div>

                {hasGroups && (
                    <>
                        <div className="flex flex-col gap-2">
                            <span className="text-body-sm font-medium">تقسيم الأوراق</span>
                            <Segmented
                                label="تقسيم الأوراق"
                                value={layout}
                                onValueChange={setLayout}
                                options={LAYOUTS}
                            />
                        </div>
                        <fieldset className="flex flex-col gap-2">
                            <legend className="mb-2 text-body-sm font-medium">الأفواج</legend>
                            <div className="scrollbar-wraper max-h-48 overflow-y-auto rounded-xl border p-2">
                                {groups.map((group) => (
                                    <label
                                        key={group.id}
                                        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-accent"
                                    >
                                        <Checkbox
                                            checked={groupIds.includes(group.id)}
                                            onCheckedChange={() => toggleGroup(group.id)}
                                        />
                                        فوج {group.name}
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        {ungroupedCount > 0 && (
                            <Banner
                                title={
                                    allGroups
                                        ? `يشمل الملف ${ungroupedCount} طالب بدون فوج`
                                        : "الطلاب بدون فوج غير مشمولين عند تحديد أفواج معينة"
                                }
                            />
                        )}
                    </>
                )}

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        إلغاء
                    </Button>
                    <Button onClick={submit} disabled={!canExport}>
                        <Download className="h-4 w-4" />
                        تصدير
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
