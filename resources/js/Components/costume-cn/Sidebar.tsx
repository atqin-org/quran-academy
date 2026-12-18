import { useState } from "react";
import { Link, router, usePage } from "@inertiajs/react";
import { LogOut, PanelRight } from "lucide-react";
import ApplicationLogo from "@/Components/ApplicationLogo";
import ProfileMenu from "@/Components/costume-cn/ProfileMenu";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import { Button } from "@/Components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/Components/ui/tooltip";
import { sidebarLinks } from "@/Data/Routes";
import { cn } from "@/lib/utils";
import { TUser } from "@/types";

interface SidebarProps {
    auth: TUser;
    isCollapsed?: boolean;
    toggleSidebar?: () => void;
    /** Inside the mobile drawer: always open, without its own frame. */
    mobile?: boolean;
}

export default function Sidebar({ auth, isCollapsed = false, toggleSidebar, mobile = false }: SidebarProps) {
    const { url } = usePage();
    const path = url.split("?")[0];
    const collapsed = isCollapsed && !mobile;
    const [confirmLogout, setConfirmLogout] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    const links = sidebarLinks.filter((link) => link.visibleFor.includes(auth.role));

    const logout = () =>
        router.post(route("logout"), {}, { onStart: () => setLoggingOut(true), onFinish: () => setLoggingOut(false) });

    return (
        <aside
            className={cn(
                "flex h-full flex-col",
                !mobile && "rounded-2xl border bg-card transition-[width] duration-base ease-standard",
                !mobile && (collapsed ? "w-20" : "w-60 lg:w-[264px]")
            )}
        >
            <div className={cn("flex items-center gap-3 p-4", collapsed && "flex-col")}>
                <ApplicationLogo className="h-10 w-auto shrink-0" />
                {!collapsed && (
                    <div className="min-w-0 flex-1">
                        <div className="font-display text-h5 font-bold">أثر</div>
                        <div className="truncate text-body-xs text-fg-muted">نظام النوادي القرآنية</div>
                    </div>
                )}
                {!mobile && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        onClick={toggleSidebar}
                        aria-label={collapsed ? "توسيع القائمة" : "طي القائمة"}
                        aria-expanded={!collapsed}
                    >
                        <PanelRight className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    </Button>
                )}
            </div>

            <nav aria-label="القائمة" className="scrollbar-wraper flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-2">
                {!collapsed && <span className="px-3 pb-1 text-body-xs text-fg-muted">القائمة</span>}
                <TooltipProvider delayDuration={100}>
                    {links.map(({ href, label, icon: Icon }) => {
                        const selected = path === href || path.startsWith(`${href}/`);

                        return (
                            <Tooltip key={href}>
                                <TooltipTrigger asChild>
                                    <Link
                                        href={href}
                                        aria-current={selected ? "page" : undefined}
                                        aria-label={collapsed ? label : undefined}
                                        className={cn(
                                            "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-instant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                            collapsed && "justify-center",
                                            selected
                                                ? "bg-subtle text-foreground"
                                                : "text-fg-secondary hover:bg-canvas hover:text-foreground dark:hover:bg-subtle"
                                        )}
                                    >
                                        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                                        {!collapsed && label}
                                    </Link>
                                </TooltipTrigger>
                                {collapsed && <TooltipContent side="left">{label}</TooltipContent>}
                            </Tooltip>
                        );
                    })}
                </TooltipProvider>
            </nav>

            <div className={cn("flex items-center gap-1 border-t p-3", collapsed && "flex-col")}>
                <ProfileMenu auth={auth} isCollapsed={collapsed} mobile={mobile} />
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 shrink-0"
                    onClick={() => setConfirmLogout(true)}
                    aria-label="تسجيل الخروج"
                    title="تسجيل الخروج"
                >
                    <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </Button>
            </div>

            <ConfirmDialog
                open={confirmLogout}
                onOpenChange={setConfirmLogout}
                title="تسجيل الخروج؟"
                description="ستُغلق الجلسة على هذا المتصفح. التغييرات غير المحفوظة لن تُحفظ."
                confirmLabel="تسجيل الخروج"
                onConfirm={logout}
                processing={loggingOut}
                destructive
            />
        </aside>
    );
}
