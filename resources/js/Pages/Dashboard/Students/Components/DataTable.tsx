import { useEffect, useMemo, useRef, useState } from "react";
import { router } from "@inertiajs/react";
import { flexRender, getCoreRowModel, useReactTable, type VisibilityState } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Download, SearchX } from "lucide-react";
import EmptyState from "@/Components/shared/EmptyState";
import FilterMenu from "@/Components/shared/FilterMenu";
import LinkPagination, { type PageLink } from "@/Components/shared/LinkPagination";
import SearchInput from "@/Components/shared/SearchInput";
import { Button } from "@/Components/ui/button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Skeleton } from "@/Components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import { getColumns, type StudentDisplay } from "./Columns";

export interface StudentFilters {
    categories: { id: number; name: string; students_count: number; gender: string | null }[];
    clubs: { id: number; name: string; students_count: number }[];
    genders: { gender: string; total: number }[];
}

interface StudentsTableProps {
    students: { data: StudentDisplay[]; links: PageLink[]; from: number | null; to: number | null; total: number };
    archived: boolean;
    isAdmin: boolean;
    filters: StudentFilters;
}

const SORTS = [
    { value: "created_at", label: "تاريخ الإضافة" },
    { value: "name", label: "الاسم" },
    { value: "birthdate", label: "العمر" },
    { value: "ahzab", label: "الأحزاب" },
];

const PER_PAGE = [10, 25, 50, 100];

/** The details below the student's name cover these, so they start hidden. */
const HIDDEN_AT_FIRST: VisibilityState = {
    العمر: false,
    الجنس: false,
    الفئة: false,
    "الاشتراك الشهري": false,
    "انتهاء الاشتراك": false,
};

function readQuery() {
    const params = new URLSearchParams(location.search);
    const list = (name: string) =>
        [...params.entries()].filter(([key]) => key.startsWith(`${name}[`)).map(([, value]) => value);

    return {
        search: params.get("search") ?? "",
        sortBy: params.get("sortBy") ?? "created_at",
        sortType: params.get("sortType") === "asc" ? "asc" : "desc",
        gender: list("gender"),
        clubs: list("clubs"),
        categories: list("categories"),
        perPage: Number(params.get("per_page") ?? 10),
    };
}

export default function StudentsTable({ students, archived, isAdmin, filters }: StudentsTableProps) {
    const [query, setQuery] = useState(readQuery);
    const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(HIDDEN_AT_FIRST);
    const [isLoading, setIsLoading] = useState(false);
    const firstRender = useRef(true);

    const update = (changes: Partial<typeof query>) => setQuery((current) => ({ ...current, ...changes }));

    const filterParams = {
        search: query.search || undefined,
        sortBy: query.sortBy,
        sortType: query.sortType,
        gender: query.gender.length > 0 ? query.gender : undefined,
        clubs: query.clubs.length > 0 ? query.clubs : undefined,
        categories: query.categories.length > 0 ? query.categories : undefined,
    };

    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }

        const timer = setTimeout(() => {
            setIsLoading(true);
            router.get(
                route("students.index"),
                {
                    ...filterParams,
                    per_page: query.perPage !== 10 ? query.perPage : undefined,
                    archived: archived || undefined,
                },
                { preserveState: true, preserveScroll: true, onFinish: () => setIsLoading(false) }
            );
        }, 300);

        return () => clearTimeout(timer);
    }, [query]);

    const columns = useMemo(() => getColumns(archived, isAdmin), [archived, isAdmin]);
    const table = useReactTable({
        data: students.data,
        columns,
        getCoreRowModel: getCoreRowModel(),
        onColumnVisibilityChange: setColumnVisibility,
        state: { columnVisibility },
    });

    const genderTotal = (gender: string) => filters.genders.find((item) => item.gender === gender)?.total ?? 0;
    const hasFilters =
        query.search !== "" || query.gender.length + query.clubs.length + query.categories.length > 0;
    const SortArrow = query.sortType === "asc" ? ArrowUp : ArrowDown;

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                    value={query.search}
                    onValueChange={(search) => update({ search })}
                    placeholder="ابحث باسم الطالب"
                    className="xl:w-80"
                />
                <FilterMenu
                    label="الجنس"
                    selected={query.gender}
                    onChange={(gender) => update({ gender })}
                    options={[
                        { value: "male", label: "الذكور", count: genderTotal("male") },
                        { value: "female", label: "الإناث", count: genderTotal("female") },
                    ]}
                />
                <FilterMenu
                    label="الفئة"
                    selected={query.categories}
                    onChange={(categories) => update({ categories })}
                    options={filters.categories.map((category) => ({
                        value: String(category.id),
                        label: categoryLabel(category.name, category.gender),
                        count: category.students_count,
                    }))}
                />
                <FilterMenu
                    label="النادي"
                    selected={query.clubs}
                    onChange={(clubs) => update({ clubs })}
                    options={filters.clubs.map((club) => ({
                        value: String(club.id),
                        label: club.name,
                        count: club.students_count,
                    }))}
                />

                <div className="flex flex-wrap items-center gap-2 lg:ms-auto">
                    <div className="flex">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="rounded-e-none border-e-0">
                                    <ArrowUpDown className="h-4 w-4" />
                                    {SORTS.find((sort) => sort.value === query.sortBy)?.label}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuRadioGroup
                                    value={query.sortBy}
                                    onValueChange={(sortBy) => update({ sortBy })}
                                >
                                    {SORTS.map((sort) => (
                                        <DropdownMenuRadioItem key={sort.value} value={sort.value}>
                                            {sort.label}
                                        </DropdownMenuRadioItem>
                                    ))}
                                </DropdownMenuRadioGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <Button
                            variant="outline"
                            size="icon"
                            className="rounded-s-none"
                            aria-label={query.sortType === "asc" ? "ترتيب تصاعدي" : "ترتيب تنازلي"}
                            title={query.sortType === "asc" ? "تصاعدي" : "تنازلي"}
                            onClick={() => update({ sortType: query.sortType === "asc" ? "desc" : "asc" })}
                        >
                            <SortArrow className="h-4 w-4" />
                        </Button>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline">
                                <Columns3 className="h-4 w-4" />
                                الأعمدة
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {table
                                .getAllColumns()
                                .filter((column) => column.getCanHide())
                                .map((column) => (
                                    <DropdownMenuCheckboxItem
                                        key={column.id}
                                        checked={column.getIsVisible()}
                                        onSelect={(event) => event.preventDefault()}
                                        onCheckedChange={(visible) => column.toggleVisibility(!!visible)}
                                    >
                                        {column.id}
                                    </DropdownMenuCheckboxItem>
                                ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                        variant="outline"
                        onClick={() => window.open(route("students.export", filterParams), "_new")}
                    >
                        <Download className="h-4 w-4" />
                        تصدير
                    </Button>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border" aria-busy={isLoading}>
                <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((group) => (
                            <TableRow key={group.id}>
                                {group.headers.map((header) => (
                                    <TableHead key={header.id}>
                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                    </TableHead>
                                ))}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {isLoading &&
                            Array.from({ length: Math.min(query.perPage, 10) }, (_, index) => (
                                <TableRow key={index}>
                                    <TableCell colSpan={table.getVisibleLeafColumns().length}>
                                        <div className="flex items-center gap-3">
                                            <Skeleton className="size-9 rounded-lg" />
                                            <Skeleton className="h-4 w-48" />
                                            <Skeleton className="ms-auto h-4 w-1/3" />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        {!isLoading &&
                            table.getRowModel().rows.map((row) => (
                                <TableRow key={row.id}>
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell key={cell.id}>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                    </TableBody>
                </Table>
                {!isLoading && students.data.length === 0 && (
                    <EmptyState
                        icon={SearchX}
                        title={hasFilters ? "لا يوجد طلاب بهذه المرشّحات" : "لا يوجد طلاب هنا بعد"}
                        description={hasFilters ? "غيّر الفئة أو النادي، أو امسح المرشّحات لعرض كل الطلاب." : undefined}
                        action={
                            hasFilters && (
                                <Button
                                    variant="outline"
                                    onClick={() => update({ search: "", gender: [], clubs: [], categories: [] })}
                                >
                                    مسح المرشّحات
                                </Button>
                            )
                        }
                    />
                )}
            </div>

            {students.total > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-body-sm text-fg-muted">
                        <Select value={String(query.perPage)} onValueChange={(value) => update({ perPage: Number(value) })}>
                            <SelectTrigger className="h-9 w-20" aria-label="عدد الصفوف في الصفحة">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {PER_PAGE.map((option) => (
                                    <SelectItem key={option} value={String(option)}>
                                        {option}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        عرض {students.from} إلى {students.to} من {students.total}
                    </div>
                    <LinkPagination links={students.links} />
                </div>
            )}
        </div>
    );
}

/** Two categories can share a name and differ only by gender. */
export function categoryLabel(name: string, gender?: string | null): string {
    if (gender === "male") {
        return `${name} (ذكور)`;
    }
    return gender === "female" ? `${name} (إناث)` : name;
}
