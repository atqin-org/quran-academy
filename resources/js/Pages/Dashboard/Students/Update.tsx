import { Head, Link, useForm } from "@inertiajs/react";
import { differenceInYears } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import Avatar from "@/Components/costume-cn/Avatar";
import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import PageHeader from "@/Components/shared/PageHeader";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { AccessMap, categoriesForClub } from "@/lib/utils";
import { PageProps } from "@/types";
import { categoryLabel } from "./Components/DataTable";
import StudentForm from "./Components/StudentForm";
import { TSiblings, TStudentForm, TStudentFormDB } from "./Types/Student";

const FORM_ID = "student-form";

const SHARED_GUARDIAN: Record<string, string> = { both: "نفس الأب والأم", father: "نفس الأب", mother: "نفس الأم" };

interface UpdateProps extends PageProps {
    student: TStudentFormDB;
    siblings: TSiblings[];
    clubs: { id: number; name: string }[];
    categories: { id: number; name: string; gender?: "male" | "female" | null }[];
    accessMap?: AccessMap;
}

export default function Update({ auth, student, siblings, clubs, categories, accessMap }: UpdateProps) {
    const { data, setData, post, processing, errors, isDirty } = useForm<TStudentForm & Record<string, any>>({
        firstName: student.first_name,
        lastName: student.last_name,
        gender: student.gender,
        birthdate: student.birthdate,
        socialStatus: student.social_status,
        hasCronicDisease: student.cronic_disease ? "yes" : "no",
        cronicDisease: student.cronic_disease || "",
        familyStatus: student.family_status || "",
        father: {
            name: student.father?.name || "",
            job: student.father?.job || "",
            phone: student.father?.phone || "",
        },
        mother: {
            name: student.mother?.name || "",
            job: student.mother?.job || "",
            phone: student.mother?.phone || "",
        },
        club: student.club_id.toString(),
        category: student.category_id.toString(),
        group_id: student.group_id?.toString(),
        subscription: student.subscription,
        picture: student.picture || undefined,
        file: student.file || undefined,
        memorizationDirection: student.memorization_direction || "descending",
    });

    // /students/{id}/edit
    const id = window.location.pathname.split("/").at(-2)!;
    const name = `${student.first_name} ${student.last_name}`;

    const submit = () =>
        post(route("students.update", id), {
            onSuccess: () => toast.success("تم تحديث بيانات الطالب"),
            onError: () => toast.error("يرجى التحقق من البيانات"),
        });

    return (
        <DashboardLayout user={auth.user}>
            <Head title={`تعديل ${name}`} />
            <PageHeader
                title="تحديث بيانات الطالب"
                breadcrumbs={[
                    { label: "الطلاب", href: route("students.index") },
                    { label: name, href: route("students.show", id) },
                ]}
                description={name}
                actions={
                    <>
                        {isDirty && <span className="text-body-sm text-warning-fg">تغييرات غير محفوظة</span>}
                        <Button variant="outline" asChild>
                            <Link href={route("students.show", id)}>إلغاء</Link>
                        </Button>
                        <Button type="submit" form={FORM_ID} disabled={processing}>
                            {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                            حفظ التعديلات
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
                mode="edit"
                onSubmit={submit}
            />

            {siblings.length > 0 && (
                <section className="flex flex-col gap-4">
                    <h2 className="text-h3 font-bold">الإخوة ({siblings.length})</h2>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {siblings.map((sibling) => (
                            <SiblingCard key={sibling.id} sibling={sibling} />
                        ))}
                    </div>
                </section>
            )}
        </DashboardLayout>
    );
}

function SiblingCard({ sibling }: { sibling: TSiblings }) {
    return (
        <article className="flex flex-col gap-4 rounded-xl border bg-card p-4">
            <div className="flex items-center gap-3">
                <Avatar user={{ name: sibling.first_name, last_name: sibling.last_name }} size="md" />
                <div className="min-w-0 flex-1">
                    <Link
                        href={route("students.edit", sibling.id)}
                        className="block truncate text-sm font-semibold hover:underline"
                    >
                        {sibling.first_name} {sibling.last_name}
                    </Link>
                    <div className="text-body-xs text-fg-muted">
                        {categoryLabel(sibling.category.name, sibling.category.gender)} ·{" "}
                        {differenceInYears(new Date(), new Date(sibling.birthdate))} سنة
                    </div>
                </div>
                <Badge variant="secondary">{SHARED_GUARDIAN[sibling.shared_guardian] ?? sibling.shared_guardian}</Badge>
            </div>
            <DetailList>
                <DetailRow label="الأحزاب">{sibling.ahzab}</DetailRow>
                <DetailRow label="الاشتراك">
                    <Expiry date={sibling.subscription_expire_at} />
                </DetailRow>
                <DetailRow label="التأمين">
                    <Expiry date={sibling.insurance_expire_at} />
                </DetailRow>
            </DetailList>
        </article>
    );
}

function Expiry({ date }: { date?: string | null }) {
    if (!date) {
        return <>-</>;
    }

    const today = new Date().setHours(0, 0, 0, 0);
    const expired = new Date(date).getTime() < today;

    return (
        <Badge dot={expired} variant={expired ? "destructive" : "secondary"}>
            {new Date(date).toLocaleDateString("fr-DZ")}
        </Badge>
    );
}
