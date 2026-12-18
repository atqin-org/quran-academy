import { format, isToday, isValid, parseISO } from "date-fns";
import { arDZ } from "date-fns/locale";
import { cn } from "@/lib/utils";

/** Day number above the month name. */
export default function DateTile({ date }: { date: string | Date }) {
    const value = typeof date === "string" ? parseISO(date) : date;
    const today = isValid(value) && isToday(value);

    return (
        <div
            className={cn(
                "flex size-12 shrink-0 flex-col items-center justify-center rounded-lg",
                today ? "bg-success-soft text-success-fg" : "bg-subtle"
            )}
        >
            <span className="font-display text-h5 font-bold leading-5">
                {isValid(value) ? format(value, "dd") : "-"}
            </span>
            <span className={cn("text-[11px] leading-4", !today && "text-fg-muted")}>
                {isValid(value) ? format(value, "MMMM", { locale: arDZ }) : ""}
            </span>
        </div>
    );
}
