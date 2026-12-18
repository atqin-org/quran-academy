import { useCallback, useMemo, useState } from "react";
import { Head, router } from "@inertiajs/react";
import axios from "axios";
import { debounce } from "lodash";
import { LayoutDashboard, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { Category, Club, Group, Statistics, StatisticsFilters as TStatisticsFilters, TUser, Widget } from "@/types";
import CustomizeMenu from "./Components/CustomizeMenu";
import StatisticsFilters, { RANGES } from "./Components/StatisticsFilters";
import WidgetGrid from "./Components/WidgetGrid";

interface StatisticsIndexProps {
    auth: { user: TUser };
    layout: Widget[];
    statistics: Statistics;
    clubs: Club[];
    categories: Category[];
    groups: Group[];
    filters: TStatisticsFilters;
}

export default function StatisticsIndex({
    auth,
    layout: initialLayout,
    statistics: initialStatistics,
    clubs,
    categories,
    groups: initialGroups,
    filters: initialFilters,
}: StatisticsIndexProps) {
    const [widgets, setWidgets] = useState<Widget[]>(initialLayout);
    const [statistics, setStatistics] = useState<Statistics>(initialStatistics);
    const [filters, setFilters] = useState<TStatisticsFilters>(initialFilters);
    const [groups, setGroups] = useState<Group[]>(initialGroups);
    const [isLoading, setIsLoading] = useState(false);

    const saveLayout = useMemo(
        () =>
            debounce(async (newWidgets: Widget[]) => {
                try {
                    await axios.put("/statistics/layout", { widgets: newWidgets });
                } catch {
                    toast.error("تعذّر حفظ ترتيب اللوحة");
                }
            }, 1000),
        []
    );

    const changeLayout = useCallback(
        (newWidgets: Widget[]) => {
            setWidgets(newWidgets);
            saveLayout(newWidgets);
        },
        [saveLayout]
    );

    const toggleWidget = (id: string) =>
        changeLayout(
            widgets.map((widget) => (widget.id === id ? { ...widget, visible: !widget.visible } : widget))
        );

    const resetLayout = () => {
        saveLayout.cancel();
        router.delete("/statistics/layout", { preserveScroll: true, preserveState: false });
    };

    const changeFilters = async (newFilters: TStatisticsFilters) => {
        setFilters(newFilters);
        setIsLoading(true);
        try {
            const params = Object.fromEntries(Object.entries(newFilters).filter(([, value]) => value));
            const response = await axios.get("/statistics/data", { params });
            setStatistics(response.data.statistics);
            setGroups(response.data.groups);
        } catch {
            toast.error("تعذّر تحميل الإحصائيات. حاول مرة أخرى.");
        } finally {
            setIsLoading(false);
        }
    };

    const hiddenCount = widgets.filter((widget) => !widget.visible).length;
    const range = RANGES.find((item) => item.value === filters.range)?.label;
    const club = clubs.find((item) => item.id === filters.club_id)?.name ?? "جميع النوادي";

    const customize = (variant: "outline" | "ghost") => (
        <CustomizeMenu widgets={widgets} onToggle={toggleWidget} onReset={resetLayout}>
            <Button variant={variant}>
                <SlidersHorizontal className="h-4 w-4" />
                تخصيص اللوحة
            </Button>
        </CustomizeMenu>
    );

    return (
        <DashboardLayout user={auth.user}>
            <Head title="الإحصائيات" />
            <PageHeader title="الإحصائيات" description={`${range} · ${club}`} actions={customize("outline")} />

            <StatisticsFilters
                filters={filters}
                clubs={clubs}
                categories={categories}
                groups={groups}
                onFilterChange={changeFilters}
                isLoading={isLoading}
            />

            {hiddenCount === widgets.length ? (
                <EmptyState
                    icon={LayoutDashboard}
                    title="كل المؤشرات مخفية"
                    description="اختر المؤشرات التي تريد رؤيتها في هذه اللوحة."
                    action={customize("outline")}
                    className="rounded-xl border"
                />
            ) : (
                <WidgetGrid
                    widgets={widgets}
                    statistics={statistics}
                    onLayoutChange={changeLayout}
                    onToggleVisibility={toggleWidget}
                    isLoading={isLoading}
                />
            )}

            {hiddenCount > 0 && hiddenCount < widgets.length && (
                <div className="flex flex-wrap items-center justify-center gap-x-4 rounded-xl bg-subtle px-4 py-2 text-body-sm text-fg-muted">
                    المؤشرات المخفية: {hiddenCount}
                    {customize("ghost")}
                </div>
            )}
        </DashboardLayout>
    );
}
