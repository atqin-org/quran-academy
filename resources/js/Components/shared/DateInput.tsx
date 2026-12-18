import { useEffect, useState } from "react";
import { format, isValid, parse } from "date-fns";
import { arDZ } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/Components/ui/calendar";
import { Input } from "@/Components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/Components/ui/popover";

interface DateInputProps {
    id?: string;
    value: Date | string | null | undefined;
    onChange: (date: Date | undefined) => void;
    /** Latest date that can be picked. */
    max?: Date;
    invalid?: boolean;
    placeholder?: string;
}

const FORMAT = "dd/MM/yyyy";
const OLDEST = new Date(1900, 0, 1);

const toText = (value: DateInputProps["value"]): string => {
    const date = value ? new Date(value) : null;
    return date && isValid(date) ? format(date, FORMAT) : "";
};

/** Date typed as 14/03/2016, 14-03-2016 or 14032016, or picked from a calendar. */
export default function DateInput({
    id,
    value,
    onChange,
    max,
    invalid,
    placeholder = "يوم / شهر / سنة",
}: DateInputProps) {
    const [text, setText] = useState(() => toText(value));
    const [open, setOpen] = useState(false);

    useEffect(() => setText(toText(value)), [value]);

    const commit = () => {
        const digits = text.replace(/\D/g, "");
        const typed = digits.length === 8 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : text;
        const date = parse(typed, FORMAT, new Date());

        if (isValid(date) && date >= OLDEST) {
            onChange(date);
            setText(format(date, FORMAT));
        } else {
            onChange(undefined);
        }
    };

    const selected = value ? new Date(value) : undefined;

    return (
        <div className="relative">
            <Input
                id={id}
                inputMode="numeric"
                dir="ltr"
                className="pe-3 ps-12 text-end"
                value={text}
                placeholder={placeholder}
                aria-invalid={invalid}
                onChange={(event) => setText(event.target.value)}
                onBlur={commit}
            />
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <button
                        type="button"
                        aria-label="اختيار من التقويم"
                        className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-lg text-fg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <CalendarIcon className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                        mode="single"
                        locale={arDZ}
                        defaultMonth={selected}
                        selected={selected}
                        onSelect={(date) => {
                            onChange(date);
                            setOpen(false);
                        }}
                        startMonth={OLDEST}
                        endMonth={max ?? new Date(new Date().getFullYear() + 1, 11)}
                        captionLayout="dropdown"
                        disabled={(date) => date < OLDEST || (max !== undefined && date > max)}
                        autoFocus
                    />
                </PopoverContent>
            </Popover>
        </div>
    );
}
