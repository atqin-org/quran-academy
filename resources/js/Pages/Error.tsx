import { Head, Link, usePage } from "@inertiajs/react";
import { Copy, RotateCw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/Components/ui/button";
import { Toaster } from "@/Components/ui/sonner";
import { PageProps } from "@/types";

interface ErrorPageProps {
    status: number;
    /** When it happened, to find the matching line in the server log. */
    time: string;
}

const MESSAGES: Record<number, { title: string; description: string }> = {
    403: { title: "لا تملك صلاحية لهذه الصفحة", description: "إن كنت تحتاج إليها فاطلب الصلاحية من المشرف العام." },
    404: { title: "الصفحة غير موجودة", description: "ربما حُذفت، أو أن الرابط غير صحيح." },
    419: { title: "انتهت الجلسة", description: "أعد تحميل الصفحة ثم حاول مرة أخرى." },
    500: {
        title: "تعذّر تحميل الصفحة",
        description: "حدث خطأ في الخادم. أعد المحاولة بعد قليل، وإن تكرر الخطأ فأرسل الرمز أدناه للدعم.",
    },
    503: { title: "الموقع قيد الصيانة", description: "سنعود بعد قليل." },
};

export default function Error({ status, time }: ErrorPageProps) {
    const { auth } = usePage<Partial<PageProps>>().props;
    const { title, description } = MESSAGES[status] ?? MESSAGES[500];
    const code = `${status} · ${time}`;

    const copy = () =>
        navigator.clipboard
            .writeText(code)
            .then(() => toast.success("نُسخ رمز الخطأ"))
            .catch(() => toast.error("تعذّر النسخ، انقل الرمز يدويًا"));

    return (
        <div className="flex h-[100svh] items-center justify-center overflow-y-auto bg-background bg-star-pattern p-5">
            <Head title={title} />
            <Toaster />
            <main className="flex w-full max-w-xl flex-col items-center gap-2 rounded-3xl border bg-card px-6 py-12 text-center shadow-raised">
                <span className="mb-2 flex size-14 items-center justify-center rounded-full bg-subtle">
                    <TriangleAlert className="h-6 w-6" strokeWidth={1.75} aria-hidden />
                </span>
                <h1 className="text-h2 font-bold">{title}</h1>
                <p className="max-w-md text-body-md text-fg-muted">{description}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {status >= 500 || status === 419 ? (
                        <Button onClick={() => window.location.reload()}>
                            <RotateCw className="h-4 w-4" />
                            إعادة المحاولة
                        </Button>
                    ) : (
                        <Button asChild>
                            <Link href={auth?.user ? route("students.index") : route("login")}>
                                {auth?.user ? "العودة إلى الطلاب" : "تسجيل الدخول"}
                            </Link>
                        </Button>
                    )}
                    {status >= 500 && (
                        <Button variant="outline" onClick={copy}>
                            <Copy className="h-4 w-4" />
                            نسخ رمز الخطأ
                        </Button>
                    )}
                </div>
                <p dir="ltr" className="mt-4 font-mono text-body-xs text-fg-muted">
                    {code}
                </p>
            </main>
        </div>
    );
}
