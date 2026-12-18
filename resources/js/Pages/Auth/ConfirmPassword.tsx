import { FormEventHandler } from "react";
import { Head, useForm } from "@inertiajs/react";
import Field from "@/Components/shared/Field";
import PasswordInput from "@/Components/shared/PasswordInput";
import { Button } from "@/Components/ui/button";
import GuestLayout from "@/Layouts/GuestLayout";

export default function ConfirmPassword() {
    const { data, setData, post, processing, errors, reset } = useForm({ password: "" });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route("password.confirm"), { onFinish: () => reset("password") });
    };

    return (
        <GuestLayout title="تأكيد كلمة السر" description="هذه الصفحة محمية. أدخل كلمة السر للمتابعة.">
            <Head title="تأكيد كلمة السر" />

            <form onSubmit={submit} className="flex flex-col gap-5">
                <Field label="كلمة السر" htmlFor="password" error={errors.password}>
                    <PasswordInput
                        id="password"
                        name="password"
                        value={data.password}
                        autoComplete="current-password"
                        autoFocus
                        aria-invalid={!!errors.password}
                        onChange={(event) => setData("password", event.target.value)}
                    />
                </Field>
                <Button size="lg" className="w-full" disabled={processing}>
                    تأكيد
                </Button>
            </form>
        </GuestLayout>
    );
}
