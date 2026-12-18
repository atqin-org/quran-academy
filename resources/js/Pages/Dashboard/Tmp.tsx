import { Head } from "@inertiajs/react";
import { Wrench } from "lucide-react";
import EmptyState from "@/Components/shared/EmptyState";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";

export default function Tmp({ auth }: PageProps) {
    return (
        <DashboardLayout user={auth.user}>
            <Head title="قيد الإنشاء" />
            <EmptyState
                icon={Wrench}
                title="هذه الصفحة قيد الإنشاء"
                description="اختر صفحة أخرى من القائمة للمتابعة."
                className="my-auto"
            />
        </DashboardLayout>
    );
}
