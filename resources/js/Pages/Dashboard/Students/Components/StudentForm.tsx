import { useEffect, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { usePage } from "@inertiajs/react";
import axios from "axios";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import Dropzone from "@/Components/costume-cn/Dropzone";
import FileUploaded from "@/Components/costume-cn/FileUploaded";
import DateInput from "@/Components/shared/DateInput";
import Field from "@/Components/shared/Field";
import SectionCard from "@/Components/shared/SectionCard";
import Segmented from "@/Components/shared/Segmented";
import { Input } from "@/Components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Switch } from "@/Components/ui/switch";
import { FormSchema } from "@/Data/Zod/Students";
import { money } from "@/lib/domain";
import type { PageProps } from "@/types";
import { TStudentForm } from "../Types/Student";
import { categoryLabel } from "./DataTable";

interface Group {
    id: number;
    name: string;
    students_count: number;
}

interface StudentFormProps {
    /** Lets a submit button outside the form send it. */
    formId: string;
    data: TStudentForm;
    setData: (key: string, value: any) => void;
    errors: Record<string, string | undefined>;
    clubs: { id: number; name: string }[];
    categories: { id: number; name: string; gender?: "male" | "female" | null }[];
    mode: "create" | "edit";
    onSubmit: () => void;
}

const VALIDATED = [
    "firstName",
    "lastName",
    "gender",
    "birthdate",
    "socialStatus",
    "hasCronicDisease",
    "cronicDisease",
    "familyStatus",
    "father",
    "mother",
    "club",
    "category",
    "subscription",
    "insurance",
    "picture",
    "file",
] as const;

export default function StudentForm({
    formId,
    data,
    setData: setValue,
    errors,
    clubs,
    categories,
    mode,
    onSubmit,
}: StudentFormProps) {
    const { insuranceFee } = usePage<PageProps>().props;
    const [groups, setGroups] = useState<Group[]>([]);
    const form = useForm<any>({ resolver: zodResolver(FormSchema), defaultValues: data });

    /** Changing a field clears its message; one phone number is enough for both parents. */
    const setData = (key: string, value: any) => {
        form.clearErrors(key === "father" || key === "mother" ? ["father", "mother"] : key);
        setValue(key, value);
    };

    // The club and the category decide which groups exist.
    useEffect(() => {
        if (!data.club || !data.category) {
            setGroups([]);
            setData("group_id", undefined);
            return;
        }

        axios
            .get(route("groups.index"), { params: { club_id: data.club, category_id: data.category } })
            .then(({ data: response }) => {
                const found: Group[] = response.groups ?? [];
                setGroups(found);
                if (found.length === 0) {
                    setData("group_id", undefined);
                } else if (!data.group_id) {
                    setData("group_id", String(found[0].id));
                }
            })
            .catch(() => {
                setGroups([]);
                setData("group_id", undefined);
            });
    }, [data.club, data.category]);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        VALIDATED.forEach((field) => form.setValue(field, data[field]));

        if (await form.trigger()) {
            onSubmit();
        } else {
            toast.error("يرجى التحقق من البيانات");
        }
    };

    /** Error of a field, from the browser check first, then from the server. */
    const errorOf = (path: string): string | undefined =>
        (form.getFieldState(path, form.formState).error?.message as string | undefined) ?? errors[path];

    const text = (
        path: keyof TStudentForm,
        label: string,
        options: { hint?: string; placeholder?: string; numeric?: boolean } = {}
    ) => (
        <Field label={label} htmlFor={path} error={errorOf(path)} hint={options.hint}>
            <Input
                id={path}
                value={(data[path] as string | undefined) ?? ""}
                placeholder={options.placeholder}
                inputMode={options.numeric ? "numeric" : undefined}
                aria-invalid={!!errorOf(path)}
                onChange={(event) =>
                    setData(path, options.numeric ? event.target.value.replace(/\D/g, "") : event.target.value)
                }
            />
        </Field>
    );

    const choice = (
        path: keyof TStudentForm,
        label: string,
        placeholder: string,
        options: { value: string; label: string }[]
    ) => (
        <Field label={label} htmlFor={path} error={errorOf(path)}>
            <Select value={(data[path] as string | undefined) ?? ""} onValueChange={(value) => setData(path, value)}>
                <SelectTrigger id={path} aria-invalid={!!errorOf(path)}>
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </Field>
    );

    const guardian = (parent: "father" | "mother", key: "name" | "job" | "phone", label: string) => {
        const path = `${parent}.${key}`;
        return (
            <Field label={label} htmlFor={path} error={errorOf(path)}>
                <Input
                    id={path}
                    value={data[parent]?.[key] ?? ""}
                    dir={key === "phone" ? "ltr" : undefined}
                    className={key === "phone" ? "text-end" : undefined}
                    inputMode={key === "phone" ? "tel" : undefined}
                    aria-invalid={!!errorOf(path)}
                    onChange={(event) =>
                        setData(parent, {
                            ...data[parent],
                            [key]: key === "phone" ? event.target.value.replace(/\D/g, "") : event.target.value,
                        })
                    }
                />
            </Field>
        );
    };

    const document = (path: "picture" | "file", label: string) => (
        <Field label={label} error={errorOf(path)}>
            {data[path] ? (
                <FileUploaded file={data[path]!} setData={setData} name={path} />
            ) : (
                <Dropzone onDrop={(files) => files.length > 0 && setData(path, files[0])} />
            )}
        </Field>
    );

    return (
        <form id={formId} onSubmit={submit} noValidate className="grid items-start gap-4 xl:grid-cols-2">
            <SectionCard title="1 · بيانات الطالب">
                <Grid>
                    {choice(
                        "club",
                        "النادي",
                        "اختر النادي",
                        clubs.map((club) => ({ value: String(club.id), label: club.name }))
                    )}
                    <Field label="تاريخ الميلاد" htmlFor="birthdate" error={errorOf("birthdate")}>
                        <DateInput
                            id="birthdate"
                            value={data.birthdate}
                            onChange={(date) => setData("birthdate", date)}
                            max={new Date()}
                            invalid={!!errorOf("birthdate")}
                        />
                    </Field>
                    {text("firstName", "الاسم")}
                    {text("lastName", "اللقب")}
                    {choice("gender", "الجنس", "اختر الجنس", [
                        { value: "male", label: "ذكر" },
                        { value: "female", label: "أنثى" },
                    ])}
                    {choice("socialStatus", "الحالة الاجتماعية", "اختر الحالة", [
                        { value: "good", label: "ميسورة" },
                        { value: "mid", label: "متوسطة" },
                        { value: "low", label: "معوزة" },
                    ])}
                    <Field
                        label="هل يعاني من مرض مزمن؟"
                        error={errorOf("hasCronicDisease")}
                        className={data.hasCronicDisease === "yes" ? undefined : "sm:col-span-2"}
                    >
                        <Segmented
                            label="مرض مزمن"
                            value={data.hasCronicDisease ?? ""}
                            onValueChange={(value) => setData("hasCronicDisease", value)}
                            options={[
                                { value: "no", label: "لا" },
                                { value: "yes", label: "نعم" },
                            ]}
                        />
                    </Field>
                    {data.hasCronicDisease === "yes" && text("cronicDisease", "ما هو المرض؟")}
                </Grid>
            </SectionCard>

            <SectionCard title="2 · العائلة" description="رقم هاتف واحد على الأقل مطلوب، للأب أو الأم.">
                <Grid>
                    <div className="sm:col-span-2">
                        {text("familyStatus", "الحالة العائلية", { placeholder: "ملاحظات إن وجدت" })}
                    </div>
                    {guardian("father", "name", "اسم الأب")}
                    {guardian("father", "job", "وظيفة الأب")}
                    <div className="sm:col-span-2">{guardian("father", "phone", "رقم هاتف الأب")}</div>
                    {guardian("mother", "name", "اسم الأم")}
                    {guardian("mother", "job", "وظيفة الأم")}
                    <div className="sm:col-span-2">{guardian("mother", "phone", "رقم هاتف الأم")}</div>
                </Grid>
            </SectionCard>

            <SectionCard title="3 · البرنامج والاشتراك">
                <Grid>
                    {choice(
                        "category",
                        "الفئة",
                        "اختر الفئة",
                        categories.map((category) => ({
                            value: String(category.id),
                            label: categoryLabel(category.name, category.gender),
                        }))
                    )}
                    {groups.length > 0 ? (
                        choice(
                            "group_id",
                            "الفوج",
                            "اختر الفوج",
                            groups.map((group) => ({
                                value: String(group.id),
                                label: `فوج ${group.name} (${group.students_count} طالبًا)`,
                            }))
                        )
                    ) : (
                        <Field label="الفوج" hint="لا أفواج في هذه الفئة." error={errorOf("group_id")}>
                            <Input value="" placeholder="بدون فوج" disabled aria-label="الفوج" />
                        </Field>
                    )}
                    <Field
                        label="اتجاه الحفظ"
                        error={errorOf("memorizationDirection")}
                        className="sm:order-last sm:col-span-2"
                    >
                        <Segmented
                            label="اتجاه الحفظ"
                            value={data.memorizationDirection ?? "descending"}
                            onValueChange={(value) => setData("memorizationDirection", value)}
                            options={[
                                { value: "descending", label: "تنازلي (60 ← 1)" },
                                { value: "ascending", label: "تصاعدي (1 ← 60)" },
                            ]}
                        />
                    </Field>
                    {text("subscription", "الاشتراك الشهري (د.ج)", {
                        numeric: true,
                        hint: "اكتب 0 إذا كان الطالب معفى.",
                    })}
                    {mode === "create" && (
                        <Field label="التأمين" htmlFor="insurance" error={errorOf("insurance")}>
                            <label className="flex h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 text-sm">
                                دُفع · {money(insuranceFee)} سنويًا
                                <Switch
                                    id="insurance"
                                    checked={data.insurance}
                                    onCheckedChange={(value) => setData("insurance", value)}
                                />
                            </label>
                        </Field>
                    )}
                </Grid>
            </SectionCard>

            <SectionCard title="4 · الوثائق">
                <Grid>
                    {document("picture", "الصورة الشخصية")}
                    {document("file", "شهادة الميلاد")}
                </Grid>
            </SectionCard>
        </form>
    );
}

function Grid({ children }: { children: ReactNode }) {
    return <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>;
}
