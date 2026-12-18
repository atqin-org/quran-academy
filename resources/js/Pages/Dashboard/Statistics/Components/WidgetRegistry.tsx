import { DropdownMenuItem } from "@/Components/ui/dropdown-menu";
import type { Accent } from "@/lib/domain";
import { Statistics } from "@/types";
import {
    BookOpen,
    Building2,
    CalendarCheck,
    CircleAlert,
    Download,
    Layers,
    PieChart,
    Table2,
    Trophy,
    UserCog,
    UserX,
    Users,
    Wallet,
    type LucideIcon,
} from "lucide-react";
import { ReactNode } from "react";
import AttendanceChartWidget from "./widgets/AttendanceChartWidget";
import AttendanceRateWidget from "./widgets/AttendanceRateWidget";
import CategoryBreakdownWidget, {
    exportCategoryBreakdownToCSV,
} from "./widgets/CategoryBreakdownWidget";
import FinancialTotalWidget from "./widgets/FinancialTotalWidget";
import MostAbsentWidget from "./widgets/MostAbsentWidget";
import NegativeCreditWidget from "./widgets/NegativeCreditWidget";
import PersonnelWidget from "./widgets/PersonnelWidget";
import ProgressOverviewWidget from "./widgets/ProgressOverviewWidget";
import RevenueByClubWidget from "./widgets/RevenueByClubWidget";
import RevenueByTypeWidget from "./widgets/RevenueByTypeWidget";
import StudentCountWidget from "./widgets/StudentCountWidget";
import StudentsByCategoryWidget from "./widgets/StudentsByCategoryWidget";
import StudentsByClubCategoryWidget from "./widgets/StudentsByClubCategoryWidget";
import StudentsByClubWidget from "./widgets/StudentsByClubWidget";
import TopPerformersWidget from "./widgets/TopPerformersWidget";

export interface WidgetDefinition {
    type: string;
    title: string;
    /** Shown on a soft coloured chip next to the title: green for money and memorization, orange for attendance, blue for people, red for what needs attention. */
    icon: LucideIcon;
    accent: Accent;
    component: React.FC<{ statistics: Statistics }>;
    getMenuItems?: (statistics: Statistics) => ReactNode;
}

export const widgetRegistry: Record<string, WidgetDefinition> = {
    financial_total: {
        type: "financial_total",
        icon: Wallet,
        accent: "success",
        title: "إجمالي الإيرادات",
        component: FinancialTotalWidget,
    },
    revenue_by_type: {
        type: "revenue_by_type",
        icon: PieChart,
        accent: "success",
        title: "الإيرادات حسب النوع",
        component: RevenueByTypeWidget,
    },
    revenue_by_club: {
        type: "revenue_by_club",
        icon: Building2,
        accent: "success",
        title: "الإيرادات حسب النادي",
        component: RevenueByClubWidget,
    },
    attendance_rate: {
        type: "attendance_rate",
        icon: CalendarCheck,
        accent: "warning",
        title: "نسبة الحضور",
        component: AttendanceRateWidget,
    },
    attendance_chart: {
        type: "attendance_chart",
        icon: CalendarCheck,
        accent: "warning",
        title: "توزيع الحضور",
        component: AttendanceChartWidget,
    },
    student_count: {
        type: "student_count",
        icon: Users,
        accent: "info",
        title: "عدد الطلاب",
        component: StudentCountWidget,
    },
    students_by_club: {
        type: "students_by_club",
        icon: Building2,
        accent: "info",
        title: "الطلاب حسب النادي",
        component: StudentsByClubWidget,
    },
    negative_credit: {
        type: "negative_credit",
        icon: CircleAlert,
        accent: "danger",
        title: "رصيد سالب",
        component: NegativeCreditWidget,
    },
    personnel_by_role: {
        type: "personnel_by_role",
        icon: UserCog,
        accent: "info",
        title: "الموظفون",
        component: PersonnelWidget,
    },
    progress_overview: {
        type: "progress_overview",
        icon: BookOpen,
        accent: "success",
        title: "نظرة على التقدم",
        component: ProgressOverviewWidget,
    },
    top_performers: {
        type: "top_performers",
        icon: Trophy,
        accent: "success",
        title: "أفضل المتفوقين",
        component: TopPerformersWidget,
    },
    most_absent: {
        type: "most_absent",
        icon: UserX,
        accent: "danger",
        title: "الأكثر غيابًا",
        component: MostAbsentWidget,
    },
    students_by_category: {
        type: "students_by_category",
        icon: Layers,
        accent: "info",
        title: "الطلاب حسب الفئة",
        component: StudentsByCategoryWidget,
    },
    students_by_club_category: {
        type: "students_by_club_category",
        icon: Layers,
        accent: "info",
        title: "الطلاب حسب النادي والفئة",
        component: StudentsByClubCategoryWidget,
    },
    category_breakdown: {
        type: "category_breakdown",
        icon: Table2,
        accent: "info",
        title: "تقرير الطلاب حسب الفئة",
        component: CategoryBreakdownWidget,
        getMenuItems: (statistics: Statistics) => (
            <DropdownMenuItem
                onSelect={() =>
                    exportCategoryBreakdownToCSV(
                        statistics.students.category_breakdown
                    )
                }
            >
                <Download className="h-4 w-4 text-fg-muted" />
                تصدير
            </DropdownMenuItem>
        ),
    },
};

export function getWidgetDefinition(type: string): WidgetDefinition | undefined {
    return widgetRegistry[type];
}
