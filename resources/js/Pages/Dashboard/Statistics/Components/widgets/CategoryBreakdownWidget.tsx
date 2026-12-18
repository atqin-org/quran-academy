import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import { cn } from "@/lib/utils";
import { CategoryBreakdown, CategoryBreakdownRow, Statistics } from "@/types";
import WidgetEmpty from "../WidgetEmpty";

const COLUMNS: { key: keyof CategoryBreakdownRow; short: string; label: string; tone?: string }[] = [
    { key: "has_insurance", short: "مؤمّن", label: "مؤمّن" },
    { key: "monthly_paid", short: "مسدد", label: "مسدد الاشتراك", tone: "text-success-fg" },
    { key: "exempt", short: "معفى", label: "معفى", tone: "text-info-fg" },
    { key: "late_payment", short: "متأخر", label: "متأخر في الدفع", tone: "text-danger-fg" },
    { key: "total", short: "المجموع", label: "المجموع", tone: "font-bold" },
];

export function exportCategoryBreakdownToCSV({ rows, totals }: CategoryBreakdown) {
    const lines = [
        ["الفئة", ...COLUMNS.map((column) => column.label)],
        ...[...rows, totals].map((row) => [row.category_name, ...COLUMNS.map((column) => row[column.key])]),
    ];
    /** Excel only reads Arabic correctly when the file starts with a byte order mark. */
    const content = "﻿" + lines.map((line) => line.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `تقرير_الطلاب_حسب_الفئة_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}

export default function CategoryBreakdownWidget({ statistics }: { statistics: Statistics }) {
    const { rows, totals } = statistics.students.category_breakdown;

    if (rows.length === 0) {
        return <WidgetEmpty />;
    }

    const cells = (row: CategoryBreakdownRow) =>
        COLUMNS.map((column) => (
            <TableCell key={column.key} className={cn("px-2 py-2", column.tone)}>
                {row[column.key]}
            </TableCell>
        ));

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead className="h-9 px-2">الفئة</TableHead>
                    {COLUMNS.map((column) => (
                        <TableHead key={column.key} className="h-9 px-2" title={column.label}>
                            {column.short}
                        </TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map((row) => (
                    <TableRow key={row.category_id}>
                        <TableCell className="min-w-24 px-2 py-2 font-medium">{row.category_name}</TableCell>
                        {cells(row)}
                    </TableRow>
                ))}
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell className="px-2 py-2 font-bold">{totals.category_name}</TableCell>
                    {cells(totals)}
                </TableRow>
            </TableFooter>
        </Table>
    );
}
