import { Head } from "@inertiajs/react";
import { useForm } from "@inertiajs/react";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { PageProps } from "@/types";
import PersonnelForm, { type PersonnelFormOptions } from "./Components/PersonnelForm";
import { TPersonnelForm } from "./Types/Personnel";

const EMPTY: TPersonnelForm = {
    firstName: "",
    lastName: "",
    mail: "",
    phone: "",
    clubs: [],
    club_categories: {},
    groups: [],
    role: undefined,
    card: undefined,
};

export default function Create({ auth, clubs, categories, groups }: PageProps<PersonnelFormOptions>) {
    const { data, setData, post, processing, errors } = useForm<TPersonnelForm & Record<string, any>>(EMPTY);

    return (
        <DashboardLayout user={auth.user}>
            <Head title="تسجيل موظف جديد" />
            <PersonnelForm
                title="تسجيل موظف جديد"
                description="يصل إلى الموظف رابط لتفعيل حسابه."
                data={data}
                setData={setData}
                errors={errors}
                clubs={clubs}
                categories={categories}
                groups={groups}
                processing={processing}
                onSubmit={() => post("/personnels")}
            />
        </DashboardLayout>
    );
}
