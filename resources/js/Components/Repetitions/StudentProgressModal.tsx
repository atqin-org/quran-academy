import { ArrowDownUp, BookOpen, Repeat } from "lucide-react";
import EmptyState from "@/Components/shared/EmptyState";
import ProgressRow from "@/Components/shared/ProgressRow";
import { RatingTag } from "@/Components/shared/StatusTag";
import { Button } from "@/Components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/Components/ui/dialog";
import { memorizedHizbs } from "@/lib/domain";
import RepetitionsBar from "./RepetitionsBar";
import type { Rating, RecentActivity } from "./types";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    student: {
        id: number;
        first_name: string;
        last_name: string;
        memorization_direction?: "ascending" | "descending";
        last_hizb_ascending?: number | null;
        last_hizb_descending?: number | null;
        tested_hizbs?: { hizb_number: number; rating: Rating | null }[];
        recent_activities?: RecentActivity[];
    };
    onChangeDirection: () => void;
    /** Missing when the student's status does not allow recording. */
    onAddMemorization?: () => void;
    onAddRepetition?: () => void;
}

function activityTitle({ type, hizb_number, thoman_number, count }: RecentActivity): string {
    const place = [
        hizb_number !== null && `الحزب ${hizb_number}`,
        thoman_number !== null && `الثمن ${thoman_number}`,
        type === "repetition" && count !== null && `${count} أثمان`,
    ].filter(Boolean);

    return [type === "memorization" ? "حفظ" : "تكرار", ...place].join(" · ");
}

export default function StudentProgressModal({
    open,
    onOpenChange,
    student,
    onChangeDirection,
    onAddMemorization,
    onAddRepetition,
}: Props) {
    const testedHizbs = student.tested_hizbs ?? [];
    const activities = student.recent_activities ?? [];
    const ascending = student.memorization_direction === "ascending";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[92vh] max-w-xl flex-col gap-0 overflow-hidden p-0">
                <DialogHeader className="px-6 pb-4 pt-6">
                    <DialogTitle>
                        {student.first_name} {student.last_name}
                    </DialogTitle>
                    <DialogDescription>رقم {student.id}</DialogDescription>
                </DialogHeader>

                <div className="scrollbar-wraper flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-6">
                    <section className="flex flex-col gap-4 rounded-xl bg-subtle p-4">
                        <div className="flex items-center justify-between gap-3">
                            <h3 className="text-h5 font-bold">التقدّم</h3>
                            <Button variant="outline" size="sm" onClick={onChangeDirection}>
                                <ArrowDownUp className="h-4 w-4" />
                                {ascending ? "تصاعدي (1 ← 60)" : "تنازلي (60 ← 1)"}
                            </Button>
                        </div>
                        <ProgressRow
                            label="حفظ"
                            value={memorizedHizbs(student.last_hizb_ascending, student.last_hizb_descending)}
                        />
                        <ProgressRow label="تكرار" value={testedHizbs.length} tone="tikrar" />
                        {testedHizbs.length > 0 && <RepetitionsBar testedHizbs={testedHizbs} />}
                    </section>

                    <section className="flex flex-col gap-2">
                        <h3 className="text-h5 font-bold">آخر النشاطات</h3>
                        {activities.length === 0 ? (
                            <EmptyState icon={BookOpen} title="لا نشاطات مسجّلة بعد" className="py-6" />
                        ) : (
                            <ul className="divide-y">
                                {activities.map((activity, index) => {
                                    const Icon = activity.type === "memorization" ? BookOpen : Repeat;
                                    return (
                                        <li key={index} className="flex items-center gap-3 py-3">
                                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-secondary">
                                                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="text-sm font-semibold">{activityTitle(activity)}</div>
                                                <div className="text-body-xs text-fg-muted">
                                                    {activity.date?.split("-").reverse().join("/")}
                                                </div>
                                            </div>
                                            {activity.rating && <RatingTag rating={activity.rating} />}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                </div>

                {(onAddMemorization || onAddRepetition) && (
                    <div className="grid grid-cols-2 gap-2 border-t px-6 py-4">
                        <Button variant="outline" onClick={onAddMemorization}>
                            <BookOpen className="h-4 w-4" />
                            تسجيل الحفظ
                        </Button>
                        <Button variant="outline" onClick={onAddRepetition}>
                            <Repeat className="h-4 w-4" />
                            تسجيل التكرار
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
