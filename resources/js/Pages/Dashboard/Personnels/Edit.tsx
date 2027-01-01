import { Head, useForm } from "@inertiajs/react";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { roleLabel } from "@/lib/domain";
import { PageProps } from "@/types";
import PersonnelForm, { type PersonnelFormOptions } from "./Components/PersonnelForm";
import { TPersonnelForm, TPersonnelFormDB } from "./Types/Personnel";

type EditProps = PageProps<
    PersonnelFormOptions & {
        personnel: TPersonnelFormDB;
        clubCategories: Record<number, number[]>;
        personnelGroups: number[];
    }
>;

export default function Edit({
    auth,
    personnel,
    clubs,
    categories,
    groups,
    clubCategories,
    personnelGroups,
}: EditProps) {
    const { data, setData, post, processing, errors } = useForm<TPersonnelForm & Record<string, any>>({
        firstName: personnel.name,
        lastName: personnel.last_name,
        mail: personnel.email,
        phone: personnel.phone || "",
        clubs: personnel.clubs.map((club) => club.id),
        club_categories: Array.isArray(clubCategories) ? {} : clubCategories,
        groups: personnelGroups,
        role: personnel.role,
        card: personnel.card || undefined,
    });

    return (
        <DashboardLayout user={auth.user}>
            <Head title="تعديل بيانات الموظف" />
            <PersonnelForm
                title="تعديل بيانات الموظف"
                description={`${personnel.name} ${personnel.last_name} · ${roleLabel(personnel.role)}`}
                data={data}
                setData={setData}
                errors={errors}
                clubs={clubs}
                categories={categories}
                groups={groups}
                processing={processing}
                onSubmit={() => post(`/personnels/${personnel.id}`)}
            />
        </DashboardLayout>
    );
}
