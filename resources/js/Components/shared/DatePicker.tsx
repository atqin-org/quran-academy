import { useState } from "react";
import { format } from "date-fns";
import { arDZ } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import { Button } from "@/Components/ui/button";
import { Calendar } from "@/Components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/Components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerProps {
    value: Date | undefined;
    onValueChange: (date: Date | undefined) => void;
    id?: string;
    placeholder?: string;
    className?: string;
}

/** Field that opens a calendar to pick one day. */
export default function DatePicker({
    value,
    onValueChange,
    id,
    placeholder = "اختر التاريخ",
    className,
}: DatePickerProps) {
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    className={cn("w-full justify-between px-3 font-normal", !value && "text-fg-subtle", className)}
                >
                    {value ? format(value, "EEEE dd/MM/yyyy", { locale: arDZ }) : placeholder}
                    <CalendarDays className="h-4 w-4 text-fg-muted" strokeWidth={1.75} />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="single"
                    defaultMonth={value}
                    selected={value}
                    onSelect={(date) => {
                        onValueChange(date);
                        setOpen(false);
                    }}
                    autoFocus
                />
            </PopoverContent>
        </Popover>
    );
}
