import { FormEventHandler } from "react";
import { Head, Link, useForm } from "@inertiajs/react";
import Banner from "@/Components/shared/Banner";
import { Button } from "@/Components/ui/button";
import GuestLayout from "@/Layouts/GuestLayout";

export default function VerifyEmail({ status }: { status?: string }) {
    const { post, processing } = useForm({});

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post(route("verification.send"));
    };

    return (
        <GuestLayout
            title="تأكيد البريد الإلكتروني"
            description="أرسلنا رابط تأكيد إلى بريدك الإلكتروني. افتحه للمتابعة، وإن لم يصلك نرسل لك رابطًا آخر."
        >
            <Head title="تأكيد البريد الإلكتروني" />

            {status === "verification-link-sent" && (
                <Banner tone="success" title="أُرسل رابط تأكيد جديد إلى بريدك الإلكتروني." />
            )}

            <form onSubmit={submit} className="flex flex-col gap-3">
                <Button size="lg" className="w-full" disabled={processing}>
                    إعادة إرسال الرابط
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
