import { formatDistanceToNow } from "date-fns";
import { arDZ } from "date-fns/locale";
import {
    Bell,
    CalendarCheck,
    CalendarClock,
    UserCheck,
    Users,
    Wallet,
    type LucideIcon,
} from "lucide-react";
import { AppNotification, CapacityOverflow } from "@/types";

export interface NotificationView {
    icon: LucideIcon;
    /** Kind of alert, e.g. "دفع متأخر". */
    label: string;
    /** Text colour class of the label. */
    tone: string;
    title: string;
    subtitle?: string;
    detail?: string;
    href?: string;
    /** Label of the button that opens `href`. */
    action?: string;
    /** An alert the server closes by itself once the problem is solved. */
    stateful: boolean;
}

const joined = (...parts: unknown[]): string => parts.filter(Boolean).join(" · ");
const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** Turns a stored notification into what the bell and the notifications page show. */
export function describeNotification({ type, data }: AppNotification): NotificationView {
    const place = joined(data.club_name, data.category_name);
    const manageUrl = text(data.manage_url) || undefined;

    switch (type) {
        case "class_over_capacity": {
            const overflow = data as unknown as CapacityOverflow;
            return {
                icon: Users,
                label: "تجاوز السعة الاستيعابية",
                tone: "text-warning-fg",
                title: overflow.kind === "group" ? `فوج ${overflow.group_name}` : place,
                subtitle: overflow.kind === "group" ? place : undefined,
                detail: `${overflow.current} طالبًا من ${overflow.capacity}`,
                href: manageUrl,
                action: "إدارة الأفواج",
                stateful: true,
            };
        }
        case "session_attendance_pending":
            return {
                icon: CalendarCheck,
                label: "حضور غير مسجّل",
                tone: "text-warning-fg",
                title: text(data.program_name) || place,
                subtitle: place,
                detail: joined(data.session_date, data.start_time),
                href: manageUrl,
                action: "تسجيل الحضور",
                stateful: true,
            };
        case "payment_overdue":
            return {
                icon: Wallet,
                label: "دفع متأخر",
                tone: "text-danger-fg",
                title: text(data.student_name),
                subtitle: place,
                detail: `الرصيد: ⁦${data.sessions_credit ?? 0}⁩`,
                href: manageUrl,
                action: "إدارة الدفع",
                stateful: true,
            };
        case "personnel_invite_accepted":
            return {
                icon: UserCheck,
                label: "قَبِل الدعوة",
                tone: "text-info-fg",
                title: text(data.personnel_name) || "موظف جديد",
                subtitle: text(data.personnel_email),
                href: route("personnels.index"),
                action: "عرض الموظفين",
                stateful: false,
            };
        case "session_starting_soon":
        case "session_attendance_reminder":
            return {
                icon: CalendarClock,
                label: type === "session_starting_soon" ? "حصة قريبة" : "تذكير تسجيل الحضور",
                tone: "text-info-fg",
                title: text(data.program_name) || place || "حصة",
                subtitle: place,
                detail: joined(data.session_date, data.start_time),
                href: manageUrl,
                action: "فتح الحصة",
                stateful: false,
            };
        default:
            return {
                icon: Bell,
                label: "تنبيه",
                tone: "text-fg-secondary",
                title: text(data.title) || "تنبيه",
                detail: text(data.message),
                href: text(data.url) || undefined,
                action: "فتح",
                stateful: false,
            };
    }
}

export function timeAgo(date: string | null): string {
    return date ? formatDistanceToNow(new Date(date), { addSuffix: true, locale: arDZ }) : "";
}
