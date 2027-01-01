import { FormEvent } from "react";
import { Link } from "@inertiajs/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import Dropzone from "@/Components/costume-cn/Dropzone";
import FileUploaded from "@/Components/costume-cn/FileUploaded";
import Banner from "@/Components/shared/Banner";
import Chip from "@/Components/shared/Chip";
import Field from "@/Components/shared/Field";
import OptionCard from "@/Components/shared/OptionCard";
import PageHeader from "@/Components/shared/PageHeader";
import SectionCard from "@/Components/shared/SectionCard";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { FormSchemaP } from "@/Data/Zod/Personnels";
import { ROLE_LABEL } from "@/lib/domain";
import { TPersonnelForm } from "../Types/Personnel";

export interface PersonnelFormOptions extends Record<string, unknown> {
    clubs: { id: number; name: string }[];
    categories?: { id: number; name: string; display_name?: string }[];
    /** Groups a member can be limited to. `deleted` ones are only listed for a member still limited to them. */
    groups?: { id: number; name: string; club_id: number; category_id: number; deleted: boolean }[];
}

interface PersonnelFormProps extends PersonnelFormOptions {
    title: string;
    description: string;
    data: TPersonnelForm;
    setData: (key: string, value: any) => void;
    /** Messages from the server. */
    errors: Record<string, string>;
    processing: boolean;
    onSubmit: () => void;
}

/** Roles that can be given here. A general admin keeps the role but cannot be made from this form. */
const ROLES = ["teacher", "staff", "moderator"];

const FIELDS = ["firstName", "lastName", "mail", "phone", "clubs", "role", "card"] as const;

export default function PersonnelForm({
    title,
    description,
    data,
    setData: updateData,
    errors,
    clubs,
    categories = [],
    groups = [],
    processing,
    onSubmit,
}: PersonnelFormProps) {
    const form = useForm<any>({ resolver: zodResolver(FormSchemaP), defaultValues: data });

    const setData = (key: string, value: any) => {
        updateData(key, value);
        form.clearErrors(key);
    };

    /** The browser's check first, then the server's. */
    const errorOf = (field: (typeof FIELDS)[number]): string | undefined =>
        (form.formState.errors[field]?.message as string | undefined) ?? errors[field];

    const toggleClub = (id: number) => {
        if (!data.clubs.includes(id)) {
            setData("clubs", [...data.clubs, id]);
            return;
        }
        const { [id]: _removed, ...remaining } = data.club_categories ?? {};
        setData(
            "clubs",
            data.clubs.filter((club) => club !== id)
        );
        setData("club_categories", remaining);
        dropGroups((group) => group.club_id === id);
    };

    const toggleCategory = (club: number, category: number) => {
        const current = data.club_categories?.[club] ?? [];
        const picked = !current.includes(category);
        setData("club_categories", {
            ...data.club_categories,
            [club]: picked ? [...current, category] : current.filter((id) => id !== category),
        });
        if (!picked) {
            dropGroups((group) => group.club_id === club && group.category_id === category);
        }
    };

    const pickedGroups = data.groups ?? [];

    /** A group only counts inside a picked category, so it goes when its category or club does. */
    const dropGroups = (gone: (group: NonNullable<PersonnelFormOptions["groups"]>[number]) => boolean) => {
        const removed = groups.filter(gone).map((group) => group.id);
        if (removed.some((id) => pickedGroups.includes(id))) {
            setData(
                "groups",
                pickedGroups.filter((id) => !removed.includes(id))
            );
        }
    };

    const toggleGroup = (group: number) =>
        setData(
            "groups",
            pickedGroups.includes(group) ? pickedGroups.filter((id) => id !== group) : [...pickedGroups, group]
        );

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        FIELDS.forEach((field) => form.setValue(field, data[field]));
        if (await form.trigger()) {
            onSubmit();
        } else {
            toast.error("يرجى التحقق من البيانات");
        }
    };

    const categoryError = (club: number) =>
        Object.entries(errors).find(
            ([key]) => key === `club_categories.${club}` || key.startsWith(`club_categories.${club}.`)
        )?.[1];

    return (
        <>
            <PageHeader
                title={title}
                description={description}
                breadcrumbs={[{ label: "الموارد البشرية", href: route("personnels.index") }]}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <Link href={route("personnels.index")}>إلغاء</Link>
                        </Button>
                        <Button type="submit" form="personnel-form" disabled={processing}>
                            {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                            حفظ المعلومات
                        </Button>
                    </>
                }
            />

            <form
                id="personnel-form"
                onSubmit={submit}
                noValidate
                className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
            >
                <div className="flex flex-col gap-6">
                    <SectionCard title="المعلومات الشخصية">
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field label="الاسم" htmlFor="firstName" error={errorOf("firstName")}>
                                <Input
                                    id="firstName"
                                    value={data.firstName}
                                    onChange={(event) => setData("firstName", event.target.value)}
                                    aria-invalid={!!errorOf("firstName")}
                                />
                            </Field>
                            <Field label="اللقب" htmlFor="lastName" error={errorOf("lastName")}>
                                <Input
                                    id="lastName"
                                    value={data.lastName}
                                    onChange={(event) => setData("lastName", event.target.value)}
                                    aria-invalid={!!errorOf("lastName")}
                                />
                            </Field>
                            <Field
                                label="البريد الإلكتروني"
                                htmlFor="mail"
                                hint="يُستعمل لتسجيل الدخول."
                                error={errorOf("mail")}
                            >
                                <Input
                                    id="mail"
                                    type="email"
                                    dir="ltr"
                                    className="text-end"
                                    placeholder="name@example.com"
                                    value={data.mail}
                                    onChange={(event) => setData("mail", event.target.value)}
                                    aria-invalid={!!errorOf("mail")}
                                />
                            </Field>
                            <Field label="رقم الهاتف" htmlFor="phone" error={errorOf("phone")}>
                                <Input
                                    id="phone"
                                    type="tel"
                                    inputMode="tel"
                                    dir="ltr"
                                    className="text-end"
                                    value={data.phone}
                                    onChange={(event) => setData("phone", event.target.value)}
                                    aria-invalid={!!errorOf("phone")}
                                />
                            </Field>
                        </div>
                    </SectionCard>

                    <SectionCard title="الدور والنادي">
                        <Group label="النادي" error={errorOf("clubs")}>
                            <div className="flex flex-wrap gap-2">
                                {clubs.map((club) => (
                                    <Chip
                                        key={club.id}
                                        active={data.clubs.includes(club.id)}
                                        onClick={() => toggleClub(club.id)}
                                    >
                                        {club.name}
                                    </Chip>
                                ))}
                            </div>
                        </Group>

                        <Group label="الدور" error={errorOf("role")}>
                            {data.role === "admin" && (
                                <Banner icon={ShieldCheck} title={`الدور الحالي: ${ROLE_LABEL.admin}`}>
                                    اختر دورًا آخر لتغييره.
                                </Banner>
                            )}
                            <div role="radiogroup" aria-label="الدور" className="grid gap-2 sm:grid-cols-3">
                                {ROLES.map((role) => (
                                    <OptionCard
                                        key={role}
                                        name="role"
                                        value={role}
                                        checked={data.role === role}
                                        onSelect={() => setData("role", role)}
                                        label={ROLE_LABEL[role]}
                                    />
                                ))}
                            </div>
                        </Group>

                        {data.role !== "admin" && data.clubs.length > 0 && categories.length > 0 && (
                            <Group
                                label="الأقسام المسموح بها"
                                hint="بدون اختيار أي قسم تُتاح جميع الأقسام في النادي. وعند اختيار قسم يمكن حصر الموظف في أفواج منه؛ بدون اختيار أي فوج يُتاح القسم كاملًا."
                            >
                                {data.clubs.map((clubId) => {
                                    const selected = data.club_categories?.[clubId] ?? [];
                                    const error = categoryError(clubId);
                                    return (
                                        <div key={clubId} className="flex flex-col gap-3 rounded-xl border p-4">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-sm font-semibold">
                                                    {clubs.find((club) => club.id === clubId)?.name}
                                                </span>
                                                <Badge variant="secondary">
                                                    {selected.length === 0 ? "جميع الأقسام" : `${selected.length} قسم`}
                                                </Badge>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {categories.map((category) => (
                                                    <Chip
                                                        key={category.id}
                                                        active={selected.includes(category.id)}
                                                        onClick={() => toggleCategory(clubId, category.id)}
                                                    >
                                                        {category.display_name ?? category.name}
                                                    </Chip>
                                                ))}
                                            </div>
                                            {error && <p className="text-body-xs text-danger-fg">{error}</p>}
                                            {categories
                                                .filter((category) => selected.includes(category.id))
                                                .map((category) => {
                                                    const options = groups.filter(
                                                        (group) =>
                                                            group.club_id === clubId &&
                                                            group.category_id === category.id
                                                    );
                                                    if (options.length === 0) {
                                                        return null;
                                                    }
                                                    const limitedTo = options.filter((group) =>
                                                        pickedGroups.includes(group.id)
                                                    );
                                                    return (
                                                        <div
                                                            key={category.id}
                                                            className="flex flex-col gap-2 border-t pt-3"
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="text-body-xs text-fg-muted">
                                                                    أفواج {category.display_name ?? category.name}
                                                                </span>
                                                                <Badge variant="secondary">
                                                                    {limitedTo.length === 0
                                                                        ? "جميع الأفواج"
                                                                        : `${limitedTo.length} فوج`}
                                                                </Badge>
                                                            </div>
                                                            <div className="flex flex-wrap gap-2">
                                                                {options.map((group) => (
                                                                    <Chip
                                                                        key={group.id}
                                                                        active={pickedGroups.includes(group.id)}
                                                                        onClick={() => toggleGroup(group.id)}
                                                                    >
                                                                        {group.deleted
                                                                            ? `${group.name} (محذوف)`
                                                                            : group.name}
                                                                    </Chip>
                                                                ))}
                                                            </div>
                                                            {limitedTo.length > 0 &&
                                                                limitedTo.every((group) => group.deleted) && (
                                                                    <p className="text-body-xs text-warning-fg">
                                                                        الأفواج المختارة محذوفة، فلا يرى الموظف شيئًا
                                                                        في هذا القسم. اختر فوجًا آخر أو ألغِ
                                                                        الاختيار.
                                                                    </p>
                                                                )}
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    );
                                })}
                                {errors.groups && (
                                    <p role="alert" className="text-body-xs text-danger-fg">
                                        {errors.groups}
                                    </p>
                                )}
                            </Group>
                        )}
                    </SectionCard>
                </div>

                <SectionCard title="بطاقة التعريف" description="jpg أو png أو pdf">
                    {data.card ? (
                        <FileUploaded file={data.card} setData={setData} name="card" />
                    ) : (
                        <Dropzone
                            onDrop={(files) => {
                                if (files.length > 0) {
                                    setData("card", files[0]);
                                }
                            }}
                        />
                    )}
                    {errorOf("card") && <p className="text-body-xs text-danger-fg">{errorOf("card")}</p>}
                </SectionCard>
            </form>
        </>
    );
}

function Group({
    label,
    hint,
    error,
    children,
}: {
    label: string;
    hint?: string;
    error?: string;
    children: React.ReactNode;
}) {
    return (
        <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-body-sm font-medium">{label}</legend>
            {hint && <p className="text-body-xs text-fg-muted">{hint}</p>}
            {children}
            {error && (
                <p role="alert" className="text-body-xs text-danger-fg">
                    {error}
                </p>
            )}
        </fieldset>
    );
}
