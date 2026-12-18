import { useEffect, useState } from "react";
import { Head } from "@inertiajs/react";
import axios from "axios";
import { formatDistanceToNow } from "date-fns";
import { arDZ } from "date-fns/locale";
import { Download, FileArchive, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/Components/shared/ConfirmDialog";
import DigitsInput from "@/Components/shared/DigitsInput";
import EmptyState from "@/Components/shared/EmptyState";
import Field from "@/Components/shared/Field";
import PageHeader from "@/Components/shared/PageHeader";
import SectionCard from "@/Components/shared/SectionCard";
import Segmented from "@/Components/shared/Segmented";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { Skeleton } from "@/Components/ui/skeleton";
import { Switch } from "@/Components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/Components/ui/table";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { BackupSettings, DatabaseBackup, PageProps } from "@/types";

type Frequency = BackupSettings["schedule_frequency"];

const FREQUENCIES: { value: Frequency; label: string; note: string }[] = [
    { value: "hourly", label: "كل ساعة", note: "سيتم النسخ عند هذه الدقيقة من كل ساعة." },
    { value: "daily", label: "يوميًا", note: "سيتم النسخ يوميًا في الوقت المحدد." },
    { value: "weekly", label: "أسبوعيًا", note: "سيتم النسخ أسبوعيًا في اليوم والوقت المحددين." },
    { value: "monthly", label: "شهريًا", note: "سيتم النسخ شهريًا في اليوم والوقت المحددين." },
];

const WEEK_DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const pad = (value: number) => String(value).padStart(2, "0");
const range = (length: number, from = 0) => Array.from({ length }, (_, index) => index + from);
const errorMessage = (error: unknown, fallback: string) =>
    (axios.isAxiosError(error) && error.response?.data?.message) || fallback;

export default function BackupDatabase({ auth }: PageProps) {
    const [view, setView] = useState("backups");
    const [backups, setBackups] = useState<DatabaseBackup[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isBackingUp, setIsBackingUp] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [toDelete, setToDelete] = useState<DatabaseBackup | null>(null);
    const [settings, setSettings] = useState<BackupSettings>({
        schedule_enabled: false,
        schedule_frequency: "daily",
        schedule_minute: 0,
        schedule_hour: 2,
        schedule_day_of_week: 0,
        schedule_day_of_month: 1,
        max_backups: 10,
        retention_days: 14,
    });

    const set = <K extends keyof BackupSettings>(key: K, value: BackupSettings[K]) =>
        setSettings((previous) => ({ ...previous, [key]: value }));

    const loadBackups = () => {
        setIsLoading(true);
        axios
            .get("/backup")
            .then(({ data }) => setBackups(data))
            .catch((error) => toast.error(errorMessage(error, "فشل في تحميل النسخ الاحتياطية")))
            .finally(() => setIsLoading(false));
    };

    useEffect(() => {
        loadBackups();
        axios
            .get("/backup/settings")
            .then(({ data }) => setSettings(data))
            .catch((error) => toast.error(errorMessage(error, "فشل في تحميل إعدادات النسخ الاحتياطي")));
    }, []);

    const create = () => {
        setIsBackingUp(true);
        axios
            .post("/backup")
            .then(({ data }) => {
                toast.success(data?.message || "تم بدء عملية النسخ الاحتياطي");
                // The job runs in the queue; give it time before reading the list again.
                setTimeout(loadBackups, 3000);
            })
            .catch((error) => toast.error(errorMessage(error, "فشل في إنشاء النسخة الاحتياطية")))
            .finally(() => setIsBackingUp(false));
    };

    const destroy = () => {
        if (!toDelete) {
            return;
        }
        const { id } = toDelete;
        setToDelete(null);
        axios
            .delete("/backup", { data: { id } })
            .then(({ data }) => {
                toast.success(data?.message || "تم حذف النسخة الاحتياطية");
                setBackups((previous) => previous.filter((backup) => backup.id !== id));
            })
            .catch((error) => toast.error(errorMessage(error, "فشل في حذف النسخة الاحتياطية")));
    };

    const save = () => {
        setIsSaving(true);
        axios
            .put("/backup/settings", settings)
            .then(({ data }) => toast.success(data?.message || "تم حفظ الإعدادات"))
            .catch((error) => toast.error(errorMessage(error, "فشل في حفظ الإعدادات")))
            .finally(() => setIsSaving(false));
    };

    const scheduled = settings.schedule_enabled;
    const frequency = settings.schedule_frequency;

    return (
        <DashboardLayout user={auth.user}>
            <Head title="النسخ الاحتياطي" />
            <PageHeader
                title="النسخ الاحتياطي"
                description="أنشئ نسخًا من قاعدة البيانات ونزّلها، وحدّد النسخ التلقائي."
                actions={
                    <Button onClick={create} disabled={isBackingUp}>
                        {isBackingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                        {isBackingUp ? "جارٍ النسخ..." : "إنشاء نسخة"}
                    </Button>
                }
            />

            <div className="flex items-center justify-between gap-3">
                <Segmented
                    label="عرض"
                    value={view}
                    onValueChange={setView}
                    options={[
                        { value: "backups", label: "النسخ" },
                        { value: "settings", label: "الإعدادات" },
                    ]}
                    className="sm:w-72"
                />
                {view === "backups" && (
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={loadBackups}
                        disabled={isLoading}
                        aria-label="تحديث القائمة"
                        title="تحديث القائمة"
                    >
                        <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                    </Button>
                )}
            </div>

            {view === "backups" && (
                <div className="overflow-hidden rounded-xl border">
                    {isLoading && (
                        <div className="flex flex-col gap-3 p-4" aria-label="جارٍ التحميل">
                            {range(4).map((index) => (
                                <Skeleton key={index} className="h-11 w-full" />
                            ))}
                        </div>
                    )}
                    {!isLoading && backups.length === 0 && (
                        <EmptyState
                            icon={FileArchive}
                            title="لا نسخ احتياطية بعد"
                            description="أنشئ نسخة الآن، أو فعّل النسخ التلقائي من الإعدادات."
                        />
                    )}
                    {!isLoading && backups.length > 0 && (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>الملف</TableHead>
                                    <TableHead>الحجم</TableHead>
                                    <TableHead>النوع</TableHead>
                                    <TableHead>تاريخ الإنشاء</TableHead>
                                    <TableHead className="w-28">
                                        <span className="sr-only">الإجراءات</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {backups.map((backup) => (
                                    <TableRow key={backup.id}>
                                        <TableCell>
                                            <bdi dir="ltr" className="font-mono text-body-sm">
                                                {backup.path}
                                            </bdi>
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            <bdi dir="ltr">{backup.formatted_size}</bdi>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="secondary">{backup.is_scheduled ? "تلقائي" : "يدوي"}</Badge>
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap" title={backup.created_at}>
                                            {formatDistanceToNow(new Date(backup.created_at), {
                                                locale: arDZ,
                                                addSuffix: true,
                                            })}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex justify-end gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-9"
                                                    aria-label="تنزيل"
                                                    title="تنزيل"
                                                    onClick={() => {
                                                        window.location.href = `/backup/download/${encodeURIComponent(backup.path)}`;
                                                    }}
                                                >
                                                    <Download className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-9 text-danger-fg hover:text-danger-fg"
                                                    aria-label="حذف"
                                                    title="حذف"
                                                    onClick={() => setToDelete(backup)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>
            )}

            {view === "settings" && (
                <div className="flex max-w-3xl flex-col gap-6">
                    <SectionCard
                        title="النسخ التلقائي"
                        description="يعمل حسب الجدول المحدد أدناه."
                        action={
                            <Switch
                                aria-label="تفعيل النسخ التلقائي"
                                checked={scheduled}
                                onCheckedChange={(checked) => set("schedule_enabled", checked)}
                            />
                        }
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            <NumberSelect
                                id="frequency"
                                label="التكرار"
                                value={frequency}
                                disabled={!scheduled}
                                onChange={(value) => set("schedule_frequency", value as Frequency)}
                                options={FREQUENCIES.map(({ value, label }) => [value, label])}
                            />
                            {frequency === "monthly" && (
                                <NumberSelect
                                    id="day_of_month"
                                    label="يوم الشهر"
                                    value={String(settings.schedule_day_of_month)}
                                    disabled={!scheduled}
                                    onChange={(value) => set("schedule_day_of_month", Number(value))}
                                    options={range(28, 1).map((day) => [String(day), String(day)])}
                                />
                            )}
                            {frequency === "weekly" && (
                                <NumberSelect
                                    id="day_of_week"
                                    label="يوم الأسبوع"
                                    value={String(settings.schedule_day_of_week)}
                                    disabled={!scheduled}
                                    onChange={(value) => set("schedule_day_of_week", Number(value))}
                                    options={WEEK_DAYS.map((day, index) => [String(index), day])}
                                />
                            )}
                            {frequency !== "hourly" && (
                                <NumberSelect
                                    id="hour"
                                    label="الساعة"
                                    value={String(settings.schedule_hour)}
                                    disabled={!scheduled}
                                    onChange={(value) => set("schedule_hour", Number(value))}
                                    options={range(24).map((hour) => [String(hour), `${pad(hour)}:00`])}
                                />
                            )}
                            <NumberSelect
                                id="minute"
                                label="الدقيقة"
                                value={String(settings.schedule_minute)}
                                disabled={!scheduled}
                                onChange={(value) => set("schedule_minute", Number(value))}
                                options={range(60).map((minute) => [String(minute), `:${pad(minute)}`])}
                            />
                        </div>
                        <p className="text-body-xs text-fg-muted">
                            {FREQUENCIES.find((item) => item.value === frequency)?.note}
                        </p>
                    </SectionCard>

                    <SectionCard title="الاحتفاظ بالنسخ">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                label="الحد الأقصى للنسخ"
                                htmlFor="max_backups"
                                hint="تُحذف النسخ الأقدم عند تجاوز هذا العدد."
                            >
                                <DigitsInput
                                    id="max_backups"
                                    value={Number.isNaN(settings.max_backups) ? "" : settings.max_backups}
                                    onValueChange={(value) => set("max_backups", parseInt(value))}
                                />
                            </Field>
                            <Field
                                label="مدة الاحتفاظ (أيام)"
                                htmlFor="retention_days"
                                hint="تُحذف النسخ الأقدم من هذه المدة."
                            >
                                <DigitsInput
                                    id="retention_days"
                                    value={Number.isNaN(settings.retention_days) ? "" : settings.retention_days}
                                    onValueChange={(value) => set("retention_days", parseInt(value))}
                                />
                            </Field>
                        </div>
                    </SectionCard>

                    <Button onClick={save} disabled={isSaving} className="w-fit">
                        {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                        حفظ الإعدادات
                    </Button>
                </div>
            )}

            <ConfirmDialog
                open={toDelete !== null}
                onOpenChange={(open) => !open && setToDelete(null)}
                title="حذف النسخة الاحتياطية؟"
                description="يُحذف الملف نهائيًا ولا يمكن استعادته."
                confirmLabel="حذف"
                onConfirm={destroy}
                destructive
            />
        </DashboardLayout>
    );
}

function NumberSelect({
    id,
    label,
    value,
    options,
    disabled,
    onChange,
}: {
    id: string;
    label: string;
    value: string;
    options: [string, string][];
    disabled: boolean;
    onChange: (value: string) => void;
}) {
    return (
        <Field label={label} htmlFor={id}>
            <Select value={value} onValueChange={onChange} disabled={disabled}>
                <SelectTrigger id={id}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {options.map(([option, text]) => (
                        <SelectItem key={option} value={option}>
                            {text}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </Field>
    );
}
