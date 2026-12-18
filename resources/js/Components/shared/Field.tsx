import type { ReactNode } from "react";
import { Label } from "@/Components/ui/label";
import { cn } from "@/lib/utils";

interface FieldProps {
    label: ReactNode;
    htmlFor?: string;
    hint?: ReactNode;
    error?: string | null;
    children: ReactNode;
    className?: string;
}

/** Label above, control, then the error or the hint below. */
export default function Field({ label, htmlFor, hint, error, children, className }: FieldProps) {
    return (
        <div className={cn("flex min-w-0 flex-col gap-2", className)}>
            <Label htmlFor={htmlFor} className="text-body-sm font-medium leading-5">
                {label}
            </Label>
            {children}
            {error && (
                <p role="alert" className="text-body-xs text-danger-fg">
                    {error}
                </p>
            )}
            {!error && hint && <p className="text-body-xs text-fg-muted">{hint}</p>}
        </div>
    );
}
