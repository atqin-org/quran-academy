import { FormEventHandler } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import Banner from "@/Components/shared/Banner";
import Field from "@/Components/shared/Field";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import GuestLayout from "@/Layouts/GuestLayout";

export default function ForgotPassword({ status }: { status?: string }) {
    const { data, setData, post, processing, errors } = useForm({ email: "" });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route("password.email"));
    };

    return (
        <GuestLayout
            title="نسيت كلمة السر؟"
            description="أدخل بريدك الإلكتروني المسجّل وسنرسل لك رابطًا لإعادة تعيين كلمة السر."
        >
            <Head title="نسيت كلمة السر" />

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
                <Button size="lg" className="w-full" disabled={processing}>
                    إرسال رابط إعادة التعيين
                </Button>
                <Button variant="ghost" asChild>
                    <Link href={route("login")}>العودة إلى تسجيل الدخول</Link>
                </Button>
            </form>
        </GuestLayout>
    );
}
