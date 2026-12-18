import { FormEventHandler } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import PasswordStrength, { isPasswordValid } from "@/Components/PasswordStrength";
import Field from "@/Components/shared/Field";
import PasswordInput from "@/Components/shared/PasswordInput";
import { Button } from "@/Components/ui/button";
import GuestLayout from "@/Layouts/GuestLayout";

export default function ForcePasswordChange() {
    const { data, setData, put, processing, errors, reset } = useForm({
        current_password: "",
        password: "",
        password_confirmation: "",
    });

    const isValid =
        data.current_password.length > 0 &&
        data.current_password !== data.password &&
        isPasswordValid(data.password, data.password_confirmation);

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        put(route("force-password.update"), {
            onFinish: () => reset("current_password", "password", "password_confirmation"),
        });
    };

    return (
        <GuestLayout
            title="تحديث كلمة السر"
            description="لأسباب أمنية، يجب تحديث كلمة السر قبل المتابعة إلى حسابك."
        >
            <Head title="تحديث كلمة السر" />

            <form onSubmit={submit} className="flex flex-col gap-5">
                <Field label="كلمة السر الحالية" htmlFor="current_password" error={errors.current_password}>
                    <PasswordInput
                        id="current_password"
                        name="current_password"
                        value={data.current_password}
                        autoComplete="current-password"
                        autoFocus
                        aria-invalid={!!errors.current_password}
                        onChange={(event) => setData("current_password", event.target.value)}
                    />
                </Field>
                <Field label="كلمة السر الجديدة" htmlFor="password" error={errors.password}>
                    <PasswordInput
                        id="password"
                        name="password"
                        value={data.password}
                        autoComplete="new-password"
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
                    حفظ كلمة السر
                </Button>
                <Button variant="ghost" type="button" asChild>
                    <Link href={route("logout")} method="post" as="button">
                        تسجيل الخروج
                    </Link>
                </Button>
            </form>
        </GuestLayout>
    );
}
