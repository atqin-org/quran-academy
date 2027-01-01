import {
    Bell,
    Building2,
    ChartColumn,
    DatabaseBackup,
    Eraser,
    GraduationCap,
    Layers,
    ScrollText,
    Send,
    User,
    Users,
    type LucideIcon,
} from "lucide-react";

interface NavLink {
    icon: LucideIcon;
    label: string;
    href: string;
    /** Roles that see the link. */
    visibleFor: string[];
}

const EVERYONE = ["admin", "moderator", "staff", "teacher"];
const ADMIN = ["admin"];

export const sidebarLinks: NavLink[] = [
    { icon: ChartColumn, label: "الإحصائيات", href: "/statistics", visibleFor: ADMIN },
    { icon: GraduationCap, label: "الطلاب", href: "/students", visibleFor: EVERYONE },
    { icon: Layers, label: "البرامج", href: "/programs", visibleFor: EVERYONE },
    { icon: Building2, label: "النوادي", href: "/clubs", visibleFor: ADMIN },
    { icon: Users, label: "الموارد البشرية", href: "/personnels", visibleFor: ADMIN },
];

/** Shown in the account menu at the bottom of the sidebar. */
export const profileMenuLinks: NavLink[] = [
    { icon: User, label: "الملف الشخصي", href: "/profile", visibleFor: EVERYONE },
    { icon: ScrollText, label: "السجلّات", href: "/system/logs", visibleFor: ADMIN },
    { icon: DatabaseBackup, label: "نسخ احتياطي", href: "/system/backup", visibleFor: ADMIN },
    { icon: Eraser, label: "تصحيح البيانات", href: "/system/data-reset", visibleFor: ADMIN },
    { icon: Bell, label: "أنواع التنبيهات", href: "/system/notification-types", visibleFor: ADMIN },
    { icon: Send, label: "دعوات الموظفين", href: "/settings/personnel-invite", visibleFor: ADMIN },
];
