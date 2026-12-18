import { FormEventHandler } from "react";
import { Head, useForm } from "@inertiajs/react";
import Field from "@/Components/shared/Field";
import PasswordInput from "@/Components/shared/PasswordInput";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import GuestLayout from "@/Layouts/GuestLayout";

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        token,
        email,
        password: "",
        password_confirmation: "",
    });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route("password.store"), { onFinish: () => reset("password", "password_confirmation") });
    };

    return (
        <GuestLayout title="إعادة تعيين كلمة السر" description="اختر كلمة سر جديدة لحسابك.">
            <Head title="إعادة تعيين كلمة السر" />

            <form onSubmit={submit} className="flex flex-col gap-5">
                <Field label="البريد الإلكتروني" htmlFor="email" error={errors.email}>
                    <Input
                        id="email"
                        type="email"
                        name="email"
                        dir="ltr"
                        className="text-end"
                        value={data.email}
                        autoComplete="username"
                        aria-invalid={!!errors.email}
                        onChange={(event) => setData("email", event.target.value)}
                    />
                </Field>
                <Field label="كلمة السر الجديدة" htmlFor="password" error={errors.password}>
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
                <Button size="lg" className="w-full" disabled={processing}>
                    تعيين كلمة السر
                </Button>
            </form>
        </GuestLayout>
    );
}
