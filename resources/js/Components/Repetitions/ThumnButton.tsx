import { Check, Minus, Plus, X, type LucideIcon } from "lucide-react";
import Field from "@/Components/shared/Field";
import { Textarea } from "@/Components/ui/textarea";
import { cn } from "@/lib/utils";
import type { RepetitionThumnDraft, ThumnResult } from "./types";

interface Props {
    thumn: RepetitionThumnDraft;
    onChange: (next: RepetitionThumnDraft) => void;
    /** Opening words of the thumn. */
    start?: string;
}

const RESULTS: { value: ThumnResult; label: string; icon: LucideIcon; tone: string }[] = [
    { value: "good", label: "صحيح", icon: Check, tone: "text-success-fg" },
    { value: "bad", label: "خطأ", icon: X, tone: "text-danger-fg" },
    { value: "skip", label: "تخطّي", icon: Minus, tone: "text-foreground" },
];

const MAX_MISTAKES = 999;

export default function ThumnButton({ thumn, onChange, start }: Props) {
    const setResult = (next: ThumnResult) => {
        // Choosing the current result again clears it.
        const result: ThumnResult = thumn.result === next ? "skip" : next;
        onChange({
            ...thumn,
            result,
            mistakes_count: result === "bad" ? thumn.mistakes_count : null,
            note: result === "bad" ? thumn.note : "",
        });
    };

    return (
        <div className="rounded-lg border bg-card p-2 ps-3">
            <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                    <div className="text-sm font-medium">الثمن {thumn.thoman_number}</div>
                    {start && (
                        <div
                            className="truncate pb-1 font-quran text-base leading-relaxed text-fg-muted"
                            title={start}
                        >
                            {start}
                        </div>
                    )}
                </div>
                <div role="radiogroup" aria-label={`الثمن ${thumn.thoman_number}`} className="flex shrink-0 gap-1">
                    {RESULTS.map(({ value, label, icon: Icon, tone }) => {
                        const active = thumn.result === value;
                        return (
                            <button
                                key={value}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                aria-label={label}
                                title={label}
                                onClick={() => setResult(value)}
                                className={cn(
                                    "flex size-9 items-center justify-center rounded-md border border-transparent transition-colors duration-instant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    active
                                        ? `border-border-strong bg-subtle ${tone}`
                                        : "text-fg-muted hover:bg-accent hover:text-foreground"
                                )}
                            >
                                <Icon className="h-4 w-4" strokeWidth={2} aria-hidden />
                            </button>
                        );
                    })}
                </div>
            </div>

            {thumn.result === "bad" && (
                <div className="mt-2 flex flex-col gap-3 border-t pb-1 pe-1 pt-3">
                    <Field label="عدد الأخطاء">
                        <MistakesStepper
                            value={thumn.mistakes_count}
                            onChange={(mistakes) => onChange({ ...thumn, mistakes_count: mistakes })}
                        />
                    </Field>
                    <Field label="ملاحظة">
                        <Textarea
                            rows={2}
                            className="min-h-0"
                            placeholder="ملاحظات حول الثمن..."
                            aria-label="ملاحظة"
                            value={thumn.note}
                            onChange={(event) => onChange({ ...thumn, note: event.target.value })}
                        />
                    </Field>
                </div>
            )}
        </div>
    );
}

function MistakesStepper({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
    const current = value ?? 0;
    const button =
        "flex w-11 shrink-0 items-center justify-center text-fg-secondary transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:text-disabled-foreground disabled:hover:bg-transparent";

    return (
        <div className="flex h-11 w-full items-stretch overflow-hidden rounded-lg border bg-card focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
            <button
                type="button"
                aria-label="زيادة"
                className={button}
                disabled={current >= MAX_MISTAKES}
                onClick={() => onChange(Math.min(MAX_MISTAKES, current + 1))}
            >
                <Plus className="h-4 w-4" />
            </button>
            <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                aria-label="عدد الأخطاء"
                value={value ?? ""}
                placeholder="0"
                onChange={(event) => {
                    const digits = event.target.value.replace(/\D+/g, "");
                    onChange(digits === "" ? null : Math.min(MAX_MISTAKES, parseInt(digits, 10)));
                }}
                className="min-w-0 flex-1 border-0 bg-transparent text-center font-display text-num-md font-bold text-danger-fg placeholder:text-fg-subtle focus:outline-none focus:ring-0"
            />
            <button
                type="button"
                aria-label="إنقاص"
                className={button}
                disabled={current <= 0}
                onClick={() => onChange(Math.max(0, current - 1))}
            >
                <Minus className="h-4 w-4" />
            </button>
        </div>
    );
}
