import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FigureProps {
    value: ReactNode;
    /** Text colour class for the number. */
    tone?: string;
    children?: ReactNode;
}

/** One large number with its details underneath. */
export default function Figure({ value, tone, children }: FigureProps) {
    return (
        <div className="flex h-full flex-col justify-center gap-4">
            <div className={cn("font-display text-num-xl font-bold", tone)}>{value}</div>
            {children}
        </div>
    );
}
