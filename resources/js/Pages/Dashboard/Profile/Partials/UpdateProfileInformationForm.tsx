import { FormEventHandler } from "react";
import { Link, useForm, usePage } from "@inertiajs/react";
import AvatarPicker from "@/Components/costume-cn/AvatarPicker";
import Banner from "@/Components/shared/Banner";
import Field from "@/Components/shared/Field";
import SectionCard from "@/Components/shared/SectionCard";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { AvatarStyle, BoringVariant, HashvatarMode, HashvatarTones, PageProps } from "@/types";

interface Props {
    mustVerifyEmail: boolean;
    status?: string;
}

export default function UpdateProfileInformationForm({ mustVerifyEmail, status }: Props) {
    const user = usePage<PageProps>().props.auth.user;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: user.name,
        last_name: user.last_name,
        phone: user.phone,
        email: user.email,
        avatar_style: (user.avatar_style ?? "initials") as AvatarStyle,
        avatar_color: user.avatar_color ?? null,
        avatar_variant: (user.avatar_variant ?? null) as BoringVariant | null,
        hashvatar_mode: (user.hashvatar_mode ?? null) as HashvatarMode | null,
        hashvatar_animated: !!user.hashvatar_animated,
        hashvatar_tones: (user.hashvatar_tones ?? null) as HashvatarTones | null,
    });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        patch(route("profile.update"));
    };

    return (
        <form onSubmit={submit} className="flex flex-col gap-6">
            <SectionCard title="الصورة الرمزية" description="تظهر في الشريط الجانبي وفي سجلّ النشاط.">
                <AvatarPicker
                    user={{ name: data.name, last_name: data.last_name }}
                    style={data.avatar_style}
                    color={data.avatar_color}
                    variant={data.avatar_variant}
                    hashvatarMode={data.hashvatar_mode}
                    hashvatarAnimated={data.hashvatar_animated}
                    hashvatarTones={data.hashvatar_tones}
                    onChange={(next) => setData((previous) => ({ ...previous, ...next }))}
                />
            </SectionCard>

            <SectionCard title="المعلومات الشخصية" description="معلومات الحساب والبريد الإلكتروني.">
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="الاسم" htmlFor="name" error={errors.name}>
                        <Input
                            id="name"
                            value={data.name}
                            onChange={(event) => setData("name", event.target.value)}
                            required
                            autoComplete="given-name"
                            aria-invalid={!!errors.name}
                        />
                    </Field>
                    <Field label="اللقب" htmlFor="last_name" error={errors.last_name}>
                        <Input
                            id="last_name"
                            value={data.last_name}
                            onChange={(event) => setData("last_name", event.target.value)}
                            required
                            autoComplete="family-name"
                            aria-invalid={!!errors.last_name}
                        />
                    </Field>
                    <Field label="رقم الهاتف" htmlFor="phone" error={errors.phone}>
                        <Input
                            id="phone"
                            type="tel"
                            inputMode="tel"
                            dir="ltr"
                            className="text-end"
                            placeholder="0555123456"
                            value={data.phone}
                            onChange={(event) => setData("phone", event.target.value)}
                            required
                            autoComplete="tel"
                            aria-invalid={!!errors.phone}
                        />
                    </Field>
                    <Field label="البريد الإلكتروني" htmlFor="email" error={errors.email}>
                        <Input
                            id="email"
                            type="email"
                            dir="ltr"
                            className="text-end"
                            value={data.email}
                            onChange={(event) => setData("email", event.target.value)}
                            required
                            autoComplete="username"
                            aria-invalid={!!errors.email}
                        />
                    </Field>
                </div>

                {mustVerifyEmail && user.email_verified_at === null && (
                    <Banner
                        tone="warning"
                        title="بريدك الإلكتروني غير مؤكَّد"
                        action={
                            <Button variant="outline" size="sm" asChild>
                                <Link href={route("verification.send")} method="post" as="button" type="button">
                                    إعادة إرسال رابط التأكيد
                                </Link>
                            </Button>
                        }
                    >
                        {status === "verification-link-sent" && "أُرسل رابط تأكيد جديد إلى بريدك الإلكتروني."}
                    </Banner>
                )}

                <div className="flex items-center gap-3">
                    <Button disabled={processing}>حفظ</Button>
                    <span role="status" className="text-body-sm text-success-fg">
                        {recentlySuccessful && "تم الحفظ بنجاح."}
                    </span>
                </div>
            </SectionCard>
        </form>
    );
}
