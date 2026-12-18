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
    role: undefined,
    card: undefined,
};

export default function Create({ auth, clubs, categories }: PageProps<PersonnelFormOptions>) {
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
                processing={processing}
                onSubmit={() => post("/personnels")}
            />
        </DashboardLayout>
    );
}
