import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "info" | "success" | "warning" | "danger";

const TONES: Record<Tone, { icon: LucideIcon; text: string }> = {
    info: { icon: Info, text: "text-fg-secondary" },
    success: { icon: CircleCheck, text: "text-success-fg" },
    warning: { icon: TriangleAlert, text: "text-warning-fg" },
    danger: { icon: CircleAlert, text: "text-danger-fg" },
};

interface BannerProps {
    tone?: Tone;
    icon?: LucideIcon;
    title: ReactNode;
    children?: ReactNode;
    action?: ReactNode;
    className?: string;
}

/** Grey message bar. Only the icon carries the tone. */
export default function Banner({ tone = "info", icon, title, children, action, className }: BannerProps) {
    const Icon = icon ?? TONES[tone].icon;

    return (
        <div
            role={tone === "danger" ? "alert" : "status"}
            className={cn("flex flex-wrap items-center gap-3 rounded-xl border bg-subtle px-4 py-3", className)}
        >
            <Icon className={cn("h-5 w-5 shrink-0", TONES[tone].text)} strokeWidth={1.75} aria-hidden />
            <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{title}</div>
                {children && <div className="text-body-sm text-fg-muted">{children}</div>}
            </div>
            {action}
        </div>
    );
}
