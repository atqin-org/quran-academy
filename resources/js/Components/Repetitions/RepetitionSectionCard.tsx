import { useMemo } from "react";
import { Trash2 } from "lucide-react";
import Field from "@/Components/shared/Field";
import { Button } from "@/Components/ui/button";
import { Textarea } from "@/Components/ui/textarea";
import MemorizedHizbSelect from "./MemorizedHizbSelect";
import RatingControl from "./RatingControl";
import TesterSelect from "./TesterSelect";
import ThumnButton from "./ThumnButton";
import type {
    AttendeeOption,
    CurrentUserOption,
    HizbOption,
    RepetitionSectionDraft,
    RepetitionThumnDraft,
    ThomanOption,
} from "./types";

interface Props {
    index: number;
    section: RepetitionSectionDraft;
    onChange: (next: RepetitionSectionDraft) => void;
    onRemove: () => void;
    canRemove: boolean;
    ahzab: HizbOption[];
    athman: ThomanOption[];
    attendees: AttendeeOption[];
    currentUser: CurrentUserOption;
    excludeStudentId: number;
    lastHizbAscending: number | null;
    lastHizbDescending: number | null;
    errors?: Record<string, string>;
}

const ORDINALS = [
    "الأول",
    "الثاني",
    "الثالث",
    "الرابع",
    "الخامس",
    "السادس",
    "السابع",
    "الثامن",
    "التاسع",
    "العاشر",
];

export default function RepetitionSectionCard({
    index,
    section,
    onChange,
    onRemove,
    canRemove,
    ahzab,
    athman,
    attendees,
    currentUser,
    excludeStudentId,
    lastHizbAscending,
    lastHizbDescending,
    errors = {},
}: Props) {
    const thomansOfHizb = useMemo(
        () => athman.filter((thoman) => thoman.hizb_id === section.hizb_id).sort((a, b) => a.number - b.number),
        [athman, section.hizb_id]
    );

    const setHizb = (hizbId: number | null) =>
        onChange({
            ...section,
            hizb_id: hizbId,
            thumns: athman
                .filter((thoman) => thoman.hizb_id === hizbId)
                .sort((a, b) => a.number - b.number)
                .map((thoman) => ({
                    thoman_id: thoman.id,
                    thoman_number: thoman.number,
                    result: "skip" as const,
                    mistakes_count: null,
                    note: "",
                })),
        });

    const setThumn = (next: RepetitionThumnDraft) =>
        onChange({
            ...section,
            thumns: section.thumns.map((thumn) => (thumn.thoman_number === next.thoman_number ? next : thumn)),
        });

    const count = (result: RepetitionThumnDraft["result"]) =>
        section.thumns.filter((thumn) => thumn.result === result).length;

    return (
        <section className="flex flex-col gap-5 rounded-xl bg-subtle p-4">
            <div className="flex min-h-9 items-center justify-between gap-3">
                <h3 className="text-h5 font-bold">المقطع {ORDINALS[index] ?? `رقم ${index + 1}`}</h3>
                <div className="flex items-center gap-2">
                    {section.thumns.length > 0 && (
                        <span className="text-body-xs text-fg-muted">
                            صحيح {count("good")} · خطأ {count("bad")}
                        </span>
                    )}
                    {canRemove && (
                        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="text-danger-fg">
                            <Trash2 className="h-4 w-4" />
                            حذف
                        </Button>
                    )}
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="الحزب" error={errors.hizb_id}>
                    <MemorizedHizbSelect
                        value={section.hizb_id}
                        onChange={setHizb}
                        ahzab={ahzab}
                        lastHizbAscending={lastHizbAscending}
                        lastHizbDescending={lastHizbDescending}
                    />
                </Field>
                <Field label="المستظهر" error={errors.tester_user_id || errors.tester_student_id}>
                    <TesterSelect
                        value={{
                            tester_user_id: section.tester_user_id,
                            tester_student_id: section.tester_student_id,
                        }}
                        onChange={(next) => onChange({ ...section, ...next })}
                        currentUser={currentUser}
                        attendees={attendees}
                        excludeStudentId={excludeStudentId}
                    />
                </Field>
            </div>

            {section.thumns.length > 0 && (
                <Field label="الأثمان">
                    {/* Two columns read downwards: 1 to 4, then 5 to 8. */}
                    <div className="grid items-start gap-2 sm:grid-cols-2">
                        {[section.thumns.slice(0, 4), section.thumns.slice(4)].map((column, columnIndex) => (
                            <div key={columnIndex} className="flex min-w-0 flex-col gap-2">
                                {column.map((thumn) => (
                                    <ThumnButton
                                        key={thumn.thoman_number}
                                        thumn={thumn}
                                        onChange={setThumn}
                                        start={thomansOfHizb.find((item) => item.number === thumn.thoman_number)?.start}
                                    />
                                ))}
                            </div>
                        ))}
                    </div>
                </Field>
            )}

            <Field label="تقييم المقطع">
                <RatingControl
                    value={section.overall_rating}
                    onChange={(rating) => onChange({ ...section, overall_rating: rating })}
                />
            </Field>

            <Field label="ملاحظات المعلم" hint="اختياري">
                <Textarea
                    rows={2}
                    placeholder="ملاحظات حول هذا المقطع..."
                    aria-label="ملاحظات المعلم"
                    value={section.remark}
                    onChange={(event) => onChange({ ...section, remark: event.target.value })}
                />
            </Field>
        </section>
    );
}
