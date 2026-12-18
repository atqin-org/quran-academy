import { Ban, Check, Clock, ShieldCheck, X, type LucideIcon } from "lucide-react";
import type { Rating } from "@/Components/Repetitions/types";

/**
 * Labels, icons and colours of the stored values. Pages read them from here and
 * never pick a colour for a status, a rating or a role themselves.
 */

export type AttendanceStatus = "present" | "absent" | "excused" | "late_excused" | "kicked";

export interface StatusMeta {
    label: string;
    /** Short form for buttons and counters. */
    short: string;
    icon: LucideIcon;
    /** Text and icon colour. */
    text: string;
    /** Dot colour. */
    dot: string;
    /** The same colour as a CSS value, for charts. */
    color: string;
}

export const ATTENDANCE: Record<AttendanceStatus, StatusMeta> = {
    present: { label: "حاضر", short: "حاضر", icon: Check, text: "text-present-fg", dot: "bg-present", color: "hsl(var(--present))" },
    absent: { label: "غائب", short: "غائب", icon: X, text: "text-absent-fg", dot: "bg-absent", color: "hsl(var(--absent))" },
    excused: { label: "غائب بعذر", short: "معذور", icon: ShieldCheck, text: "text-excused-fg", dot: "bg-excused", color: "hsl(var(--excused))" },
    late_excused: { label: "متأخر بعذر", short: "متأخر", icon: Clock, text: "text-late-fg", dot: "bg-late", color: "hsl(var(--late))" },
    kicked: { label: "مطرود", short: "مطرود", icon: Ban, text: "text-kicked-fg", dot: "bg-kicked", color: "hsl(var(--kicked))" },
};

export const ATTENDANCE_STATUSES = Object.keys(ATTENDANCE) as AttendanceStatus[];

/** Best first. */
export const RATINGS: Rating[] = ["great", "good", "mid", "bad", "not_memorized"];

export const RATING: Record<Rating, { label: string; text: string }> = {
    great: { label: "جيد جدا", text: "text-rating-great" },
    good: { label: "جيد", text: "text-rating-good" },
    mid: { label: "متوسط", text: "text-rating-mid" },
    bad: { label: "ضعيف", text: "text-rating-bad" },
    not_memorized: { label: "لم يحفظ", text: "text-rating-not-memorized" },
};

export const ROLE_LABEL: Record<string, string> = {
    admin: "مشرف عام",
    moderator: "مشرف",
    staff: "مساعد",
    teacher: "معلم",
};

export function roleLabel(role?: string | null): string {
    return role ? (ROLE_LABEL[role] ?? role) : "-";
}

/** Memorized ahzab, 0 to 60, counted from both ends without counting an overlap twice. */
export function memorizedHizbs(lastAscending?: number | null, lastDescending?: number | null): number {
    const ascending = lastAscending ?? 0;
    const descending = lastDescending ? 60 - lastDescending + 1 : 0;
    return Math.min(60, ascending + descending);
}

const NUMBER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** 1500 → "1,500 د.ج" */
/** A decorative colour for something that carries a category: green, blue, orange or red. */
export type Accent = "success" | "info" | "warning" | "danger";

/** Soft surface and matching text, for an icon chip or initials. */
export const ACCENT: Record<Accent, { chip: string; bar: string; text: string }> = {
    success: { chip: "bg-success-soft text-success-fg", bar: "bg-success", text: "text-success-fg" },
    info: { chip: "bg-info-soft text-info-fg", bar: "bg-info", text: "text-info-fg" },
    warning: { chip: "bg-warning-soft text-warning-fg", bar: "bg-warning", text: "text-warning-fg" },
    danger: { chip: "bg-danger-soft text-danger-fg", bar: "bg-danger", text: "text-danger-fg" },
};

const NAME_TINTS = [ACCENT.info.chip, ACCENT.success.chip, ACCENT.warning.chip, "bg-subtle-strong text-fg-secondary"];

/** The same soft colour for the same name every time, so a person is easy to spot in a list. Never red. */
export function nameTint(name: string): string {
    let sum = 0;
    for (const letter of name.trim()) {
        sum = (sum * 31 + letter.codePointAt(0)!) % 9973;
    }
    return NAME_TINTS[sum % NAME_TINTS.length];
}

export function money(value: number | string | null | undefined): string {
    return `${NUMBER.format(Number(value ?? 0))} د.ج`;
}

/** Arabic count form for credits: حصة واحدة، حصتان، 5 حصص، 12 حصة. */
export function sessionsLabel(count: number): string {
    const n = Math.abs(count);
    if (n === 1) {
        return "حصة واحدة";
    }
    if (n === 2) {
        return "حصتان";
    }
    return n >= 3 && n <= 10 ? `${n} حصص` : `${n} حصة`;
}

export type BalanceTone = "exempt" | "owed" | "out" | "low" | "healthy";

/** How a session balance is shown. Display only: the server decides who gets an alert. */
export function balanceTone(credit: number, subscription: number | string): BalanceTone {
    if (Number(subscription) === 0) {
        return "exempt";
    }
    if (credit < 0) {
        return "owed";
    }
    if (credit === 0) {
        return "out";
    }
    return credit <= 2 ? "low" : "healthy";
}

export const BALANCE: Record<BalanceTone, { label: string; text: string; bar: string }> = {
    exempt: { label: "معفى", text: "text-info-fg", bar: "bg-info" },
    owed: { label: "مستحق", text: "text-danger-fg", bar: "bg-danger" },
    out: { label: "نفد الرصيد", text: "text-danger-fg", bar: "bg-danger" },
    low: { label: "قارب النفاد", text: "text-warning-fg", bar: "bg-warning" },
    healthy: { label: "متوفر", text: "text-foreground", bar: "bg-progress-hifdh" },
};
