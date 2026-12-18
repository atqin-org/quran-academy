import { Fragment, type ReactNode } from "react";
import { Link } from "@inertiajs/react";
import NotificationBell from "@/Components/NotificationBell";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/Components/ui/breadcrumb";

export interface Crumb {
    label: string;
    href?: string;
}

interface PageHeaderProps {
    title: string;
    description?: ReactNode;
    /** Parent pages, outermost first. The current page is added from `title`. */
    breadcrumbs?: Crumb[];
    /** Small badge next to the title. */
    badge?: ReactNode;
    /** Buttons, with the main one last. */
    actions?: ReactNode;
    /** The notifications page hides the bell: it already lists the alerts. */
    showBell?: boolean;
}

export default function PageHeader({ title, description, breadcrumbs = [], badge, actions, showBell = true }: PageHeaderProps) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b pb-6">
            <div className="flex min-w-0 flex-col gap-1">
                {breadcrumbs.length > 0 && (
                    <Breadcrumb className="mb-1">
                        <BreadcrumbList>
                            {breadcrumbs.map((crumb) => (
                                <Fragment key={crumb.label}>
                                    <BreadcrumbItem>
                                        {crumb.href ? (
                                            <BreadcrumbLink asChild>
                                                <Link href={crumb.href}>{crumb.label}</Link>
                                            </BreadcrumbLink>
                                        ) : (
                                            crumb.label
                                        )}
                                    </BreadcrumbItem>
                                    <BreadcrumbSeparator />
                                </Fragment>
                            ))}
                            <BreadcrumbItem>
                                <BreadcrumbPage>{title}</BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                )}
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-h2 font-bold md:text-h1">{title}</h1>
                    {badge}
                </div>
                {description && <p className="text-body-md text-fg-muted">{description}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                {showBell && <NotificationBell />}
                {actions}
            </div>
        </header>
    );
}
