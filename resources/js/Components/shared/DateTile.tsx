import { format, isValid, parseISO } from "date-fns";
import { arDZ } from "date-fns/locale";

/** Day number above the month name. */
export default function DateTile({ date }: { date: string | Date }) {
    const value = typeof date === "string" ? parseISO(date) : date;

    return (
        <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-subtle">
            <span className="font-display text-h5 font-bold leading-5">
                {isValid(value) ? format(value, "dd") : "-"}
            </span>
            <span className="text-[11px] leading-4 text-fg-muted">
                {isValid(value) ? format(value, "MMMM", { locale: arDZ }) : ""}
            </span>
        </div>
    );
}
