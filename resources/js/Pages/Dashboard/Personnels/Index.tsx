import { useEffect, useMemo, useState } from "react";
import { Head, Link, router, usePage } from "@inertiajs/react";
import { Copy, MoreHorizontal, Pencil, RotateCcw, Send, UserPlus, UserX, Users } from "lucide-react";
import { toast } from "sonner";
import Avatar from "@/Components/costume-cn/Avatar";
import Chip from "@/Components/shared/Chip";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import EmptyState from "@/Components/shared/EmptyState";
import PageHeader from "@/Components/shared/PageHeader";
import SearchInput from "@/Components/shared/SearchInput";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { roleLabel } from "@/lib/domain";
import { timeAgo } from "@/lib/notifications";
import { PageProps } from "@/types";
import InviteLinkDialog, { type Invite } from "./Components/InviteLinkDialog";
import { TPersonnelFormDB } from "./Types/Personnel";

type IndexProps = PageProps<{
    personnels: TPersonnelFormDB[];
    clubs: { id: number; name: string }[];
    flash?: {
        success?: string;
        error?: string;
        warning?: string;
        invite_url?: string;
        invite_user?: string;
    };
}>;

type StatusFilter = "all" | "active" | "deactivated";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "الكل" },
    { value: "active", label: "نشط" },
    { value: "deactivated", label: "معطّل" },
];

export default function Index({ auth, personnels, clubs }: IndexProps) {
    const { flash } = usePage<IndexProps>().props;
    const [invite, setInvite] = useState<Invite | null>(null);
    const [status, setStatus] = useState<StatusFilter>("all");
    const [search, setSearch] = useState("");
    const [role, setRole] = useState("all");
    const [club, setClub] = useState("all");

    useEffect(() => {
        if (flash?.invite_url) {
            setInvite({ url: flash.invite_url, userLabel: flash.invite_user, warning: flash.warning });
            return;
        }
        if (flash?.success) {
            toast.success(flash.success);
        }
        if (flash?.error) {
            toast.error(flash.error);
        }
    }, [flash]);

    const visible = useMemo(() => {
        const query = search.trim().toLowerCase();
        return personnels.filter(
            (person) =>
                (status === "all" || (status === "deactivated") === Boolean(person.deleted_at)) &&
                [`${person.name} ${person.last_name}`, person.email, person.phone ?? ""].some((value) =>
                    value.toLowerCase().includes(query)
                ) &&
                (role === "all" || person.role === role) &&
                (club === "all" || person.clubs.some((item) => item.id === Number(club)))
        );
    }, [personnels, status, search, role, club]);

    const roles = [...new Set(personnels.map((person) => person.role))];

    const clearFilters = () => {
        setSearch("");
        setRole("all");
        setClub("all");
        setStatus("all");
    };

    return (
        <DashboardLayout user={auth.user}>
            <Head title="الموارد البشرية" />
            <PageHeader
                title="الموارد البشرية"
                description={`${personnels.length} موظفًا`}
                actions={
                    <Button asChild>
                        <Link href={route("personnels.create")}>
                            <UserPlus className="h-4 w-4" />
                            سجل جديد
                        </Link>
                    </Button>
                }
            />

            <div className="flex flex-wrap items-center gap-2">
                <SearchInput value={search} onValueChange={setSearch} placeholder="ابحث بالاسم أو البريد أو الهاتف" />
                <Select value={role} onValueChange={setRole}>
                    <SelectTrigger className="w-40" aria-label="الدور">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">جميع الأدوار</SelectItem>
                        {roles.map((item) => (
                            <SelectItem key={item} value={item}>
                                {roleLabel(item)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select value={club} onValueChange={setClub}>
                    <SelectTrigger className="w-44" aria-label="النادي">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">جميع النوادي</SelectItem>
                        {clubs.map((item) => (
                            <SelectItem key={item.id} value={String(item.id)}>
                                {item.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {STATUS_FILTERS.map((filter) => (
                    <Chip
                        key={filter.value}
                        className="h-11"
                        active={status === filter.value}
                        onClick={() => setStatus(filter.value)}
                    >
                        {filter.label}
                    </Chip>
                ))}
            </div>

            <div className="overflow-hidden rounded-xl border">
                {visible.length === 0 ? (
                    <EmptyState
                        icon={Users}
                        title="لا يوجد موظفون بهذه المرشّحات"
                        description="غيّر البحث أو امسح المرشّحات لعرض الجميع."
                        action={
                            <Button variant="outline" onClick={clearFilters}>
                                مسح المرشّحات
                            </Button>
                        }
                    />
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>الاسم</TableHead>
                                <TableHead>الهاتف</TableHead>
                                <TableHead>الدور</TableHead>
                                <TableHead>النوادي</TableHead>
                                <TableHead>آخر نشاط</TableHead>
                                <TableHead>الحالة</TableHead>
                                <TableHead className="w-16">
                                    <span className="sr-only">الإجراءات</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {visible.map((person) => (
                                <TableRow key={person.id}>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <Avatar user={person} size="md" />
                                            <div>
                                                <div className="whitespace-nowrap font-semibold">
                                                    {person.name} {person.last_name}
                                                </div>
                                                <bdi dir="ltr" className="text-body-xs text-fg-muted">
                                                    {person.email}
                                                </bdi>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <bdi dir="ltr">{person.phone || "-"}</bdi>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="secondary">{roleLabel(person.role)}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <ClubList person={person} />
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap text-fg-secondary">
                                        {timeAgo(person.last_activity_at) || "لا يوجد نشاط"}
                                    </TableCell>
                                    <TableCell>
                                        <AccountStatus person={person} />
                                    </TableCell>
                                    <TableCell>
                                        <PersonnelActions person={person} isSelf={person.id === auth.user.id} />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </div>
            <p className="text-center text-body-xs text-fg-muted">
                عرض {visible.length} من {personnels.length}
            </p>

            <InviteLinkDialog invite={invite} onClose={() => setInvite(null)} />
        </DashboardLayout>
    );
}

/** Up to two clubs in full; the rest, and the allowed categories, are in the title. */
function ClubList({ person }: { person: TPersonnelFormDB }) {
    if (person.clubs.length === 0) {
        return <span className="text-fg-muted">-</span>;
    }

    const described = person.clubs.map((club) => {
        const categories = (person.category_restrictions ?? []).filter(
            (category) => category.pivot.club_id === club.id
        );
        const groups = (person.group_restrictions ?? []).filter((group) => group.club_id === club.id);
        const limits = [
            categories.length > 0 && `${categories.length} أقسام`,
            groups.length > 0 && `${groups.length} أفواج`,
        ].filter(Boolean);
        return {
            id: club.id,
            text: [club.name, ...limits].join(" · "),
            title: `${club.name}: ${
                categories.map((category) => category.display_name ?? category.name).join("، ") || "جميع الأقسام"
            }${groups.length > 0 ? ` · الأفواج: ${groups.map((group) => group.name).join("، ")}` : ""}`,
        };
    });
    const hidden = described.slice(2);

    return (
        <div className="flex flex-wrap gap-1">
            {described.slice(0, 2).map((club) => (
                <Badge key={club.id} variant="secondary" title={club.title}>
                    {club.text}
                </Badge>
            ))}
            {hidden.length > 0 && (
                <Badge variant="outline" title={hidden.map((club) => club.title).join("\n")}>
                    <bdi dir="ltr">+{hidden.length}</bdi>
                </Badge>
            )}
        </div>
    );
}

function AccountStatus({ person }: { person: TPersonnelFormDB }) {
    if (person.deleted_at) {
        return (
            <Badge dot variant="secondary">
                معطّل
            </Badge>
        );
    }
    return person.status === "pending" ? (
        <Badge dot variant="warning">
            بانتظار التفعيل
        </Badge>
    ) : (
        <Badge dot variant="success">
            نشط
        </Badge>
    );
}

function PersonnelActions({ person, isSelf }: { person: TPersonnelFormDB; isSelf: boolean }) {
    const [confirming, setConfirming] = useState<"deactivate" | "restore" | null>(null);
    const [processing, setProcessing] = useState(false);
    const name = `${person.name} ${person.last_name}`;

    const options = {
        preserveState: false,
        onStart: () => setProcessing(true),
        onFinish: () => setProcessing(false),
    };

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-9" aria-label={`إجراءات ${name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                        <Link href={route("personnels.edit", person.id)}>
                            <Pencil className="h-4 w-4 text-fg-muted" />
                            تعديل
                        </Link>
                    </DropdownMenuItem>
                    {person.status === "pending" && !person.deleted_at && (
                        <>
                            <DropdownMenuItem
                                onSelect={() => router.post(route("personnels.copy-invite-link", person.id))}
                            >
                                <Copy className="h-4 w-4 text-fg-muted" />
                                نسخ رابط الدعوة
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onSelect={() => router.post(route("personnels.resend-invite", person.id))}
                            >
                                <Send className="h-4 w-4 text-fg-muted" />
                                إعادة إرسال الدعوة
                            </DropdownMenuItem>
                        </>
                    )}
                    <DropdownMenuSeparator />
                    {person.deleted_at ? (
                        <DropdownMenuItem onSelect={() => setConfirming("restore")}>
                            <RotateCcw className="h-4 w-4 text-fg-muted" />
                            تفعيل الحساب
                        </DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem
                            className={
                                isSelf
                                    ? "text-disabled-foreground focus:text-disabled-foreground"
                                    : "text-danger-fg focus:text-danger-fg"
                            }
                            onSelect={() => {
                                if (isSelf) {
                                    toast.error("لا يمكنك تعطيل حسابك الخاص");
                                    return;
                                }
                                setConfirming("deactivate");
                            }}
                        >
                            <UserX className="h-4 w-4" />
                            تعطيل الحساب {isSelf && "(حسابك)"}
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            <ConfirmDialog
                open={confirming === "restore"}
                onOpenChange={() => setConfirming(null)}
                title={`تفعيل حساب ${name}؟`}
                description="سيتمكن الموظف من الدخول إلى النظام مرة أخرى."
                confirmLabel="تفعيل"
                onConfirm={() => router.post(route("personnels.restore", person.id), {}, options)}
                processing={processing}
            />
            <ConfirmDialog
                open={confirming === "deactivate"}
                onOpenChange={() => setConfirming(null)}
                title={`تعطيل حساب ${name}؟`}
                description="لن يتمكن الموظف من الدخول إلى النظام. يمكنك إعادة تفعيله لاحقًا."
                confirmLabel="تعطيل"
                onConfirm={() => router.delete(route("personnels.destroy", person.id), options)}
                processing={processing}
                destructive
            />
        </>
    );
}
