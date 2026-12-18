import { FormEventHandler } from "react";
import { Head, useForm } from "@inertiajs/react";
import PasswordStrength, { isPasswordValid } from "@/Components/PasswordStrength";
import Field from "@/Components/shared/Field";
import PasswordInput from "@/Components/shared/PasswordInput";
import { Button } from "@/Components/ui/button";
import GuestLayout from "@/Layouts/GuestLayout";

interface Props {
    token: string;
    name: string;
    email: string;
    expires_at: string;
}

export default function PersonnelInvite({ token, name, email, expires_at }: Props) {
    const { data, setData, post, processing, errors, reset } = useForm({
        password: "",
        password_confirmation: "",
    });

    const isValid = isPasswordValid(data.password, data.password_confirmation);

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route("personnel-invite.store", { token }), {
            onFinish: () => reset("password", "password_confirmation"),
        });
    };

    const expiresAt = new Date(expires_at).toLocaleDateString("ar-DZ", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });

    return (
        <GuestLayout
            title="تفعيل الحساب"
            description={
                <>
                    مرحبًا <strong className="text-foreground">{name}</strong>، اختر كلمة السر لحسابك{" "}
                    <bdi dir="ltr" className="font-medium text-foreground">
                        {email}
                    </bdi>
                    . تنتهي صلاحية هذا الرابط في {expiresAt}.
                </>
            }
        >
            <Head title="تفعيل الحساب" />

            <form onSubmit={submit} className="flex flex-col gap-5">
                <Field label="كلمة السر" htmlFor="password" error={errors.password}>
                    <PasswordInput
                        id="password"
                        name="password"
                        value={data.password}
                        autoComplete="new-password"
                        autoFocus
                        aria-invalid={!!errors.password}
                        onChange={(event) => setData("password", event.target.value)}
                    />
                </Field>
                <Field
                    label="تأكيد كلمة السر"
                    htmlFor="password_confirmation"
                    error={errors.password_confirmation}
                >
                    <PasswordInput
                        id="password_confirmation"
                        name="password_confirmation"
                        value={data.password_confirmation}
                        autoComplete="new-password"
                        aria-invalid={!!errors.password_confirmation}
                        onChange={(event) => setData("password_confirmation", event.target.value)}
                    />
                </Field>
                <PasswordStrength password={data.password} confirmation={data.password_confirmation} />
                <Button size="lg" className="w-full" disabled={processing || !isValid}>
                    تفعيل الحساب
                </Button>
            </form>
        </GuestLayout>
    );
}
