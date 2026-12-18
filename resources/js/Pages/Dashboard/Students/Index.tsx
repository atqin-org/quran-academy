import { useEffect } from "react";
import { Head, Link } from "@inertiajs/react";
import { Archive, ArrowRight, Info, Plus } from "lucide-react";
import { toast } from "sonner";
import Banner from "@/Components/shared/Banner";
import type { PageLink } from "@/Components/shared/LinkPagination";
import PageHeader from "@/Components/shared/PageHeader";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";
import type { StudentDisplay } from "./Components/Columns";
import StudentsTable, { type StudentFilters } from "./Components/DataTable";

interface StudentsIndexProps extends PageProps {
    students: { data: StudentDisplay[]; links: PageLink[]; from: number | null; to: number | null; total: number };
    archived: boolean;
    dataDependencies: StudentFilters;
    flash?: { success?: string; error?: string };
}

export default function Index({ auth, students, archived, dataDependencies, flash }: StudentsIndexProps) {
    useEffect(() => {
        if (flash?.success) {
            toast.success(flash.success);
        }
        if (flash?.error) {
            toast.error(flash.error);
        }
    }, [flash]);

    return (
        <DashboardLayout user={auth.user}>
            <Head title={archived ? "أرشيف الطلاب" : "الطلاب"} />
            <PageHeader
                title={archived ? "أرشيف الطلاب" : "الطلاب"}
                description={
                    archived
                        ? `${students.total} مؤرشف · لا يظهرون في الحضور ولا في الإحصائيات`
                        : `${students.total} طالبًا · ${dataDependencies.clubs.length} نوادٍ`
                }
                actions={
                    archived ? (
                        <Button variant="outline" asChild>
                            <Link href={route("students.index")}>
                                <ArrowRight className="h-4 w-4" />
                                العودة إلى الطلاب
                            </Link>
                        </Button>
                    ) : (
                        <>
                            <Button variant="outline" asChild>
                                <Link href={route("students.index", { archived: true })}>
                                    <Archive className="h-4 w-4" />
                                    الأرشيف
                                </Link>
                            </Button>
                            <Button asChild>
                                <Link href={route("students.create")}>
                                    <Plus className="h-4 w-4" />
                                    طالب جديد
                                </Link>
                            </Button>
                        </>
                    )
                }
            />

            {archived && (
                <Banner icon={Info} title="الطلاب المؤرشفون محفوظون بسجلاتهم">
                    «استعادة» تعيد الطالب إلى قائمة ناديه بحضوره ورصيده كما كان.
                </Banner>
            )}

            <StudentsTable
                key={archived ? "archived" : "active"}
                students={students}
                archived={archived}
                isAdmin={auth.user.role === "admin"}
                filters={dataDependencies}
            />
        </DashboardLayout>
    );
}
