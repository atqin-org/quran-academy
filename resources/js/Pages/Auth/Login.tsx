import { FormEventHandler } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import { Loader2 } from "lucide-react";
import Banner from "@/Components/shared/Banner";
import Field from "@/Components/shared/Field";
import PasswordInput from "@/Components/shared/PasswordInput";
import { Button } from "@/Components/ui/button";
import { Checkbox } from "@/Components/ui/checkbox";
import { Input } from "@/Components/ui/input";
import GuestLayout from "@/Layouts/GuestLayout";

export default function Login({ status, canResetPassword }: { status?: string; canResetPassword: boolean }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: "",
        password: "",
        remember: false,
    });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route("login"), { onFinish: () => reset("password") });
    };

    return (
        <GuestLayout title="تسجيل الدخول" description="لوحة إدارة النوادي">
            <Head title="تسجيل الدخول" />

            {status && <Banner tone="success" title={status} />}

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
                        autoFocus
                        aria-invalid={!!errors.email}
                        onChange={(event) => setData("email", event.target.value)}
                    />
                </Field>
                <Field label="كلمة السر" htmlFor="password" error={errors.password}>
                    <PasswordInput
                        id="password"
                        name="password"
                        value={data.password}
                        autoComplete="current-password"
                        aria-invalid={!!errors.password}
                        onChange={(event) => setData("password", event.target.value)}
                    />
                </Field>
                <div className="flex items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-fg-secondary">
                        <Checkbox
                            name="remember"
                            checked={data.remember}
                            onCheckedChange={(checked) => setData("remember", checked === true)}
                        />
                        حفظ المعلومات
                    </label>
                    {canResetPassword && (
                        <Link href={route("password.request")} className="rounded-sm text-sm font-medium hover:underline">
                            نسيت كلمة السر؟
                        </Link>
                    )}
                </div>
                <Button size="lg" className="w-full" disabled={processing}>
                    {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                    {processing ? "جارٍ الدخول..." : "الدخول"}
                </Button>
            </form>
        </GuestLayout>
    );
}
