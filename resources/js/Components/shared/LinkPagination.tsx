import { Link } from "@inertiajs/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/Components/ui/button";
import { cn } from "@/lib/utils";

export interface PageLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface LinkPaginationProps {
    /** `links` of a Laravel paginator: previous, the pages, next. */
    links: PageLink[];
}

export default function LinkPagination({ links }: LinkPaginationProps) {
    if (links.length <= 3) {
        return null;
    }

    const previous = links[0];
    const next = links[links.length - 1];
    const pages = links.slice(1, -1);

    return (
        <nav aria-label="الصفحات" className="flex items-center gap-1">
            <Step link={previous} label="الصفحة السابقة">
                <ChevronRight className="h-4 w-4" />
            </Step>
            {pages.map((page, index) =>
                page.url ? (
                    <Link
                        key={page.label}
                        href={page.url}
                        preserveState
                        preserveScroll
                        aria-current={page.active ? "page" : undefined}
                        className={cn(
                            buttonVariants({ variant: page.active ? "default" : "ghost" }),
                            "h-9 min-w-9 rounded-md px-2 text-body-sm",
                            !page.active && "hidden sm:inline-flex"
                        )}
                    >
                        {page.label}
                    </Link>
                ) : (
                    <span key={`gap-${index}`} className="hidden px-1 text-fg-muted sm:inline">
                        …
                    </span>
                )
            )}
            <Step link={next} label="الصفحة التالية">
                <ChevronLeft className="h-4 w-4" />
            </Step>
        </nav>
    );
}

function Step({ link, label, children }: { link: PageLink; label: string; children: React.ReactNode }) {
    const className = cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-9");

    return link.url ? (
        <Link href={link.url} preserveState preserveScroll aria-label={label} className={className}>
            {children}
        </Link>
    ) : (
        <span aria-hidden className={cn(className, "text-disabled-foreground hover:bg-transparent")}>
            {children}
        </span>
    );
}
