import { Link } from "@inertiajs/react";
import { PropsWithChildren, ReactNode } from "react";
import ApplicationLogo from "@/Components/ApplicationLogo";

interface GuestLayoutProps {
    title: string;
    description?: ReactNode;
}

/** One centred card on the star pattern, for every page outside the app. */
export default function GuestLayout({ title, description, children }: PropsWithChildren<GuestLayoutProps>) {
    return (
        <div className="flex h-[100svh] flex-col items-center overflow-y-auto bg-background bg-star-pattern px-5 py-6">
            <main className="my-auto flex w-full max-w-[440px] flex-col gap-6 rounded-3xl border bg-card p-6 shadow-raised sm:p-8">
                <header className="flex flex-col gap-1">
                    <Link href="/" className="mb-3 w-fit rounded-md">
                        <ApplicationLogo className="h-14 w-auto" />
                    </Link>
                    <h1 className="text-h2 font-bold">{title}</h1>
                    {description && <div className="text-body-md text-fg-muted">{description}</div>}
                </header>
                {children}
            </main>
        </div>
    );
}
