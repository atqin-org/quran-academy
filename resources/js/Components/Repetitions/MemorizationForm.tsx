import { useMemo, useState } from "react";
import { router } from "@inertiajs/react";
import Field from "@/Components/shared/Field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Textarea } from "@/Components/ui/textarea";
import FormFooter from "./FormFooter";
import RatingControl from "./RatingControl";
import type { HizbOption, Rating, ThomanOption } from "./types";

interface Props {
    sessionId: number;
    studentId: number;
    initial: {
        status: string;
        hizb_id: number | null;
        thoman_id: number | null;
        memorization_rating: Rating | null;
        memorization_remark: string | null;
    };
    ahzab: HizbOption[];
    athman: ThomanOption[];
    onSaved: () => void;
    onCancel: () => void;
}

export default function MemorizationForm({ sessionId, studentId, initial, ahzab, athman, onSaved, onCancel }: Props) {
    const [hizbId, setHizbId] = useState<number | null>(initial.hizb_id);
    const [thomanId, setThomanId] = useState<number | null>(initial.thoman_id);
    const [rating, setRating] = useState<Rating | null>(initial.memorization_rating);
    const [remark, setRemark] = useState(initial.memorization_remark ?? "");
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const availableThumns = useMemo(
        () => athman.filter((thoman) => thoman.hizb_id === hizbId).sort((a, b) => a.number - b.number),
        [hizbId, athman]
    );
    const selectedHizb = ahzab.find((hizb) => hizb.id === hizbId);
    const selectedThumn = availableThumns.find((thoman) => thoman.id === thomanId);

    const save = (event: React.FormEvent) => {
        event.preventDefault();
        router.post(
            route("sessions.recordAttendanceBulk", sessionId),
            {
                attendance: [
                    {
                        student_id: studentId,
                        status: initial.status,
                        hizb_id: hizbId,
                        thoman_id: thomanId,
                        memorization_rating: rating,
                        memorization_remark: remark.trim() === "" ? null : remark,
                    },
                ],
            },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => {
                    setSaving(true);
                    setErrors({});
                },
                onSuccess: onSaved,
                onError: (messages) => setErrors(messages as Record<string, string>),
                onFinish: () => setSaving(false),
            }
        );
    };

    return (
        <form onSubmit={save}>
            <div className="flex flex-col gap-5 px-6 py-5">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="الحزب" htmlFor="memorization-hizb">
                        <Select
                            value={hizbId !== null ? String(hizbId) : ""}
                            onValueChange={(value) => {
                                setHizbId(value === "" ? null : Number(value));
                                setThomanId(null);
                            }}
                        >
                            <SelectTrigger id="memorization-hizb">
                                <SelectValue placeholder="اختر الحزب">
                                    {selectedHizb ? `الحزب ${selectedHizb.number}` : ""}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {ahzab.map((hizb) => (
                                    <SelectItem key={hizb.id} value={String(hizb.id)}>
                                        <OptionText title={`الحزب ${hizb.number}`} start={hizb.start} />
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field label="الثمن" htmlFor="memorization-thumn">
                        <Select
                            value={thomanId !== null ? String(thomanId) : ""}
                            onValueChange={(value) => setThomanId(value === "" ? null : Number(value))}
                            disabled={hizbId === null}
                        >
                            <SelectTrigger id="memorization-thumn">
                                <SelectValue placeholder="اختر الثمن">
                                    {selectedThumn ? `الثمن ${selectedThumn.number}` : ""}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                {availableThumns.map((thoman) => (
                                    <SelectItem key={thoman.id} value={String(thoman.id)}>
                                        <OptionText title={`الثمن ${thoman.number}`} start={thoman.start} />
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Field>
                </div>

                {selectedThumn?.start && (
                    <div className="rounded-lg bg-subtle px-4 py-3">
                        <div className="text-body-xs text-fg-muted">بداية الثمن {selectedThumn.number}</div>
                        <p className="font-quran text-xl leading-loose">{selectedThumn.start}</p>
                    </div>
                )}

                <Field label="التقييم">
                    <RatingControl value={rating} onChange={setRating} />
                </Field>

                <Field label="ملاحظات المعلم" htmlFor="memorization-remark" hint="اختياري">
                    <Textarea
                        id="memorization-remark"
                        rows={3}
                        maxLength={1000}
                        placeholder="اكتب ملاحظة قصيرة..."
                        value={remark}
                        onChange={(event) => setRemark(event.target.value)}
                    />
                </Field>
            </div>
            <FormFooter saving={saving} label="حفظ التسجيل" onCancel={onCancel} errors={errors} />
        </form>
    );
}

/** Number with the opening words below it. */
export function OptionText({ title, start }: { title: string; start?: string | null }) {
    return (
        <span className="flex flex-col items-start">
            <span>{title}</span>
            {start && <span className="font-quran text-base leading-relaxed text-fg-muted">{start}</span>}
        </span>
    );
}
