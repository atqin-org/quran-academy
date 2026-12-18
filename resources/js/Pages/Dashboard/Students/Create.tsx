import { Head, Link, useForm } from "@inertiajs/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/Components/shared/PageHeader";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { AccessMap, categoriesForClub } from "@/lib/utils";
import { PageProps } from "@/types";
import StudentForm from "./Components/StudentForm";
import { TStudentForm } from "./Types/Student";

const FORM_ID = "student-form";

const EMPTY: TStudentForm = {
    firstName: "",
    lastName: "",
    gender: undefined,
    birthdate: undefined,
    socialStatus: undefined,
    hasCronicDisease: undefined,
    cronicDisease: "",
    familyStatus: "",
    father: { name: "", job: "", phone: "" },
    mother: { name: "", job: "", phone: "" },
    club: undefined,
    category: undefined,
    subscription: "",
    insurance: false,
    picture: undefined,
    file: undefined,
    memorizationDirection: "descending",
};

interface CreateProps extends PageProps {
    clubs: { id: number; name: string }[];
    categories: { id: number; name: string; gender?: "male" | "female" | null }[];
    accessMap?: AccessMap;
}

export default function Create({ auth, clubs, categories, accessMap }: CreateProps) {
    const { data, setData, post, processing, errors } = useForm<TStudentForm & Record<string, any>>(EMPTY);

    const submit = () =>
        post(route("students.store"), {
            onSuccess: () => toast.success("تم تسجيل الطالب"),
            onError: () => toast.error("يرجى التحقق من البيانات"),
        });

    return (
        <DashboardLayout user={auth.user}>
            <Head title="تسجيل طالب جديد" />
            <PageHeader
                title="تسجيل طالب جديد"
                breadcrumbs={[{ label: "الطلاب", href: route("students.index") }]}
                description="أربعة أقسام: الطالب، العائلة، البرنامج، والوثائق."
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href={route("students.index")}>إلغاء</Link>
                        </Button>
                        <Button type="submit" form={FORM_ID} disabled={processing}>
                            {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                            تسجيل الطالب
                        </Button>
                    </>
                }
            />
            <StudentForm
                formId={FORM_ID}
                data={data}
                setData={setData}
                errors={errors as Record<string, string | undefined>}
                clubs={clubs}
                categories={categoriesForClub(categories, accessMap, data.club)}
                mode="create"
                onSubmit={submit}
            />
        </DashboardLayout>
    );
}
