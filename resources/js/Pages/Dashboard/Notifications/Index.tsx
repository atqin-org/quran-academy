import { Head, InfiniteScroll, Link, router } from "@inertiajs/react";
import { Bell, Check, Loader2, Settings2, X } from "lucide-react";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import Segmented from "@/Components/shared/Segmented";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { describeNotification, timeAgo } from "@/lib/notifications";
import { AppNotification, TUser } from "@/types";

type Filter = "unread" | "all";

interface NotificationsIndexProps {
    auth: { user: TUser };
    notifications: { data: AppNotification[]; total: number };
    filter: Filter;
}

export default function Index({ auth, notifications, filter }: NotificationsIndexProps) {
    const items = notifications.data;
    const canMarkAll = items.some((notification) => notification.dismissable && !notification.read_at);

    const setFilter = (next: Filter) =>
        router.get(route("notifications.index"), { filter: next }, { preserveScroll: true, preserveState: true });

    return (
        <DashboardLayout user={auth.user}>
            <Head title="التنبيهات" />
            <PageHeader
                title="التنبيهات"
                showBell={false}
                description={filter === "unread" ? `${notifications.total} غير مقروءة` : `${notifications.total} تنبيه`}
                actions={
                    <Button variant="outline" asChild>
                        <Link href={route("profile.edit")}>
                            <Settings2 className="h-4 w-4" />
                            إعدادات التنبيهات
                        </Link>
                    </Button>
                }
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
                <Segmented
                    label="عرض التنبيهات"
                    value={filter}
                    onValueChange={setFilter}
                    options={[
                        { value: "unread", label: "غير مقروءة" },
                        { value: "all", label: "الكل" },
                    ]}
                    className="sm:w-64"
                />
                {canMarkAll && (
                    <Button
                        variant="ghost"
                        onClick={() => router.post(route("notifications.readAll"), {}, { preserveScroll: true })}
                    >
                        <Check className="h-4 w-4" />
                        تحديد الكل كمقروء
                    </Button>
                )}
            </div>

            {items.length === 0 ? (
                <EmptyState
                    icon={Bell}
                    title={filter === "unread" ? "لا تنبيهات جديدة" : "لا توجد تنبيهات"}
                    description="ستصلك هنا تنبيهات الحضور والمدفوعات والسعة."
                />
            ) : (
                <InfiniteScroll
                    data="notifications"
                    preserveUrl
                    loading={() => (
                        <div className="flex items-center justify-center gap-2 py-4 text-body-sm text-fg-muted">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            جارٍ التحميل...
                        </div>
                    )}
                >
                    <ul className="divide-y rounded-xl border">
                        {items.map((notification) => (
                            <NotificationRow key={notification.id} notification={notification} />
                        ))}
                    </ul>
                </InfiniteScroll>
            )}
        </DashboardLayout>
    );
}

function NotificationRow({ notification }: { notification: AppNotification }) {
    const { icon: Icon, label, tone, title, subtitle, detail, href, action, stateful } =
        describeNotification(notification);
    const unread = !notification.read_at;

    return (
        <li className="flex flex-wrap items-center gap-4 p-4 transition-colors hover:bg-canvas dark:hover:bg-subtle">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-subtle text-fg-secondary">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1 basis-56">
                <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-body-sm font-medium ${tone}`}>{label}</span>
                    {unread && (
                        <Badge dot variant="info">
                            {stateful ? "نشط" : "جديد"}
                        </Badge>
                    )}
                    {!unread && stateful && <Badge variant="secondary">تم الحل</Badge>}
                </div>
                <div className="text-sm font-semibold">{title}</div>
                <div className="text-body-xs text-fg-muted">{[subtitle, detail].filter(Boolean).join(" · ")}</div>
            </div>
            <span className="text-body-xs text-fg-muted">{timeAgo(notification.created_at)}</span>
            <div className="flex items-center gap-1">
                {href && (
                    <Button variant="outline" size="sm" asChild>
                        <Link href={href}>{action}</Link>
                    </Button>
                )}
                {notification.dismissable && unread && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        aria-label="تحديد كمقروء"
                        title="تحديد كمقروء"
                        onClick={() =>
                            router.post(route("notifications.read", notification.id), {}, { preserveScroll: true })
                        }
                    >
                        <Check className="h-4 w-4" />
                    </Button>
                )}
                {notification.dismissable && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-9"
                        aria-label="إخفاء"
                        title="إخفاء"
                        onClick={() =>
                            router.delete(route("notifications.destroy", notification.id), { preserveScroll: true })
                        }
                    >
                        <X className="h-4 w-4" />
                    </Button>
                )}
            </div>
        </li>
    );
}
