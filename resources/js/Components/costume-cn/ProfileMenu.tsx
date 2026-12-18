import { Link, usePage } from "@inertiajs/react";
import Avatar from "@/Components/costume-cn/Avatar";
import ThemeSwitch from "@/Components/shared/ThemeSwitch";
import { Popover, PopoverContent, PopoverTrigger } from "@/Components/ui/popover";
import { profileMenuLinks } from "@/Data/Routes";
import { roleLabel } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { PageProps, TUser } from "@/types";

interface ProfileMenuProps {
    auth: TUser;
    isCollapsed: boolean;
    mobile?: boolean;
}

export default function ProfileMenu({ auth, isCollapsed, mobile = false }: ProfileMenuProps) {
    const links = profileMenuLinks.filter((link) => link.visibleFor.includes(auth.role));

    return (
        <Popover>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-label="قائمة الحساب"
                    className={cn(
                        "flex min-w-0 items-center gap-3 rounded-lg p-1.5 text-start transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        !isCollapsed && "flex-1"
                    )}
                >
                    <Avatar user={auth} size="md" />
                    {!isCollapsed && (
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                                {auth.name} {auth.last_name}
                            </span>
                            <span className="block truncate text-body-xs text-fg-muted">{roleLabel(auth.role)}</span>
                        </span>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-1.5" side={mobile ? "top" : "left"} align="end" sideOffset={12}>
                <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold">
                        {auth.name} {auth.last_name}
                    </p>
                    <p dir="ltr" className="truncate text-end text-body-xs text-fg-muted">
                        {auth.email}
                    </p>
                </div>
                <div className="my-1.5 h-px bg-border" />
                <nav aria-label="الحساب" className="flex flex-col">
                    {links.map(({ href, label, icon: Icon }) => (
                        <Link
                            key={href}
                            href={href}
                            className="flex min-h-10 items-center gap-2 rounded-md px-3 text-sm transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                        >
                            <Icon className="h-4 w-4 text-fg-muted" strokeWidth={1.75} />
                            {label}
                        </Link>
                    ))}
                </nav>
                <div className="my-1.5 h-px bg-border" />
                <div className="flex flex-col gap-1.5 p-1.5">
                    <span className="text-body-xs text-fg-muted">المظهر</span>
                    <ThemeSwitch />
                </div>
                <VersionLink />
            </PopoverContent>
        </Popover>
    );
}

function VersionLink() {
    const { version } = usePage<PageProps>().props;

    if (!version?.current) {
        return null;
    }

    const outdated = version.is_latest === false && version.latest;

    return (
        <a
            href={outdated && version.latest_url ? version.latest_url : version.releases_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-md px-3 py-1.5 text-body-xs text-fg-muted hover:text-foreground"
        >
            <span className="flex items-center gap-1.5">
                <span
                    aria-hidden
                    className={cn(
                        "size-1.5 rounded-full",
                        version.is_latest === true && "bg-success",
                        version.is_latest === false && "bg-warning",
                        version.is_latest === null && "bg-border-strong"
                    )}
                />
                <span dir="ltr">v{version.current}</span>
            </span>
            {version.is_latest === true && <span>أحدث إصدار</span>}
            {outdated && <span className="text-warning-fg">يتوفر الإصدار {version.latest}</span>}
            {version.is_latest === null && <span>تعذّر التحقق من الإصدار</span>}
        </a>
    );
}
