import * as React from "react";
import { arDZ } from "date-fns/locale";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { DayPicker } from "react-day-picker";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/Components/ui/button";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

const navButton = cn(buttonVariants({ variant: "outline", size: "icon" }), "absolute top-3 z-10 size-9");

function Calendar({ className, classNames, showOutsideDays = true, ...props }: CalendarProps) {
    return (
        <DayPicker
            dir="rtl"
            locale={arDZ}
            showOutsideDays={showOutsideDays}
            className={cn("relative w-fit p-3", className)}
            classNames={{
                months: "flex flex-col gap-6 sm:flex-row",
                month: "flex flex-col gap-3",
                month_caption: "flex h-9 items-center justify-center px-10",
                caption_label: "inline-flex items-center gap-1 text-sm font-semibold",
                nav: "contents",
                button_previous: cn(navButton, "start-3"),
                button_next: cn(navButton, "end-3"),
                month_grid: "w-full border-collapse",
                weekdays: "flex",
                weekday: "w-9 text-body-xs font-normal text-fg-muted",
                week: "mt-1 flex w-full",
                day: "group relative size-9 p-0 text-center text-sm",
                day_button: cn(
                    "size-9 rounded-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none",
                    "group-data-[selected]:bg-primary group-data-[selected]:text-primary-foreground"
                ),
                range_start: "rounded-s-md bg-accent",
                range_end: "rounded-e-md bg-accent",
                range_middle:
                    "bg-accent [&>button]:group-data-[selected]:bg-transparent [&>button]:group-data-[selected]:text-foreground",
                selected: "",
                today: "font-bold",
                outside: "text-fg-subtle opacity-50",
                disabled: "text-disabled-foreground",
                hidden: "invisible",
                dropdowns: "flex items-center gap-2",
                dropdown_root:
                    "relative inline-flex cursor-pointer items-center gap-1 rounded-md border border-input bg-card px-2 py-1 hover:bg-accent",
                dropdown: "absolute inset-0 z-10 cursor-pointer opacity-0",
                ...classNames,
            }}
            components={{
                Chevron: ({ orientation, className: chevronClassName }) => {
                    const Icon = {
                        left: ChevronLeft,
                        right: ChevronRight,
                        up: ChevronUp,
                        down: ChevronDown,
                    }[orientation ?? "right"];
                    return <Icon className={cn("h-4 w-4", chevronClassName)} />;
                },
            }}
            {...props}
        />
    );
}
Calendar.displayName = "Calendar";

export { Calendar };
