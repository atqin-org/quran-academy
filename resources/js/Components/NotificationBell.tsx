import { Link, router, usePage } from "@inertiajs/react";
import { Bell, Check } from "lucide-react";
import { Button } from "@/Components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/Components/ui/popover";
import { describeNotification, timeAgo } from "@/lib/notifications";
import { AppNotification, PageProps } from "@/types";

export default function NotificationBell() {
    const { notifications } = usePage<PageProps>().props;
    const unread = notifications?.unread ?? [];
    const count = notifications?.unread_count ?? 0;

    const markAllRead = () => router.post(route("notifications.readAll"), {}, { preserveScroll: true });

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    size="icon"
                    className="relative"
                    aria-label={count > 0 ? `التنبيهات، ${count} غير مقروءة` : "التنبيهات"}
                >
                    <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    {count > 0 && (
                        <span className="absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-semibold text-destructive-foreground ring-2 ring-card">
                            {count > 99 ? "99+" : count}
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" sideOffset={8} className="w-[min(400px,calc(100vw-2rem))] p-0">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                        <div className="font-display text-h5 font-bold">التنبيهات</div>
                        <div className="text-body-xs text-fg-muted">{count} غير مقروءة</div>
                    </div>
                    {unread.some((notification) => notification.dismissable) && (
                        <Button variant="ghost" size="sm" onClick={markAllRead}>
                            تحديد الكل كمقروء
                        </Button>
                    )}
                </div>
                {unread.length === 0 ? (
                    <p className="border-t px-4 py-8 text-center text-body-md text-fg-muted">لا توجد تنبيهات جديدة</p>
                ) : (
                    <ul className="scrollbar-wraper max-h-96 divide-y overflow-y-auto border-t">
                        {unread.map((notification) => (
                            <BellItem key={notification.id} notification={notification} />
                        ))}
                    </ul>
                )}
                <div className="border-t p-1.5">
                    <Button variant="ghost" className="w-full" asChild>
                        <Link href={route("notifications.index")}>عرض الكل</Link>
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}

function BellItem({ notification }: { notification: AppNotification }) {
    const { icon: Icon, label, tone, title, subtitle, detail, href } = describeNotification(notification);

    const body = (
        <>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-secondary">
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
                <span className={`block text-body-xs font-medium ${tone}`}>{label}</span>
                <span className="block truncate text-sm font-semibold">{title}</span>
                {subtitle && <span className="block truncate text-body-xs text-fg-muted">{subtitle}</span>}
                {detail && <span className="block text-body-xs text-fg-secondary">{detail}</span>}
            </span>
        </>
    );

    return (
        <li className="flex items-start gap-1 pe-2 transition-colors hover:bg-accent">
            {href ? (
                <Link href={href} className="flex min-w-0 flex-1 gap-3 py-3 ps-4">
                    {body}
                </Link>
            ) : (
                <div className="flex min-w-0 flex-1 gap-3 py-3 ps-4">{body}</div>
            )}
            <div className="flex shrink-0 flex-col items-end gap-1 py-3">
                <span className="flex items-center gap-1.5 px-1 text-body-xs text-fg-muted">
                    {timeAgo(notification.created_at)}
                    <span className="size-1.5 rounded-full bg-info" aria-hidden />
                </span>
                {notification.dismissable && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label="تحديد كمقروء"
                        title="تحديد كمقروء"
                        onClick={() =>
                            router.post(route("notifications.read", notification.id), {}, { preserveScroll: true })
                        }
                    >
                        <Check className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </li>
    );
}
