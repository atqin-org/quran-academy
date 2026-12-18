import { useState } from "react";
import { format, isSameDay } from "date-fns";
import { CalendarDays, List, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DatePicker from "@/Components/shared/DatePicker";
import EmptyState from "@/Components/shared/EmptyState";
import Field from "@/Components/shared/Field";
import Segmented from "@/Components/shared/Segmented";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { Calendar } from "@/Components/ui/calendar";
import { Checkbox } from "@/Components/ui/checkbox";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { Input } from "@/Components/ui/input";
import { sessionsLabel } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { dayOf } from "./days";

export interface SessionPreview {
    id: string;
    date: Date;
    startTime: string;
    endTime: string;
    isEnabled: boolean;
    isModified: boolean;
    /** Already saved with the program being edited. */
    isExisting?: boolean;
}

interface SessionsEditorProps {
    sessions: SessionPreview[];
    onChange: (update: (previous: SessionPreview[]) => SessionPreview[]) => void;
    /** Returns false when the day already has a session. */
    onAdd: (date: Date) => boolean;
    onRegenerate?: () => void;
    defaultMonth?: Date;
}

/** The planned sessions as a list or a calendar: switch one off, change its time, remove it or add one. */
export default function SessionsEditor({
    sessions,
    onChange,
    onAdd,
    onRegenerate,
    defaultMonth,
}: SessionsEditorProps) {
    const [view, setView] = useState<"list" | "calendar">("list");
    const [editing, setEditing] = useState<SessionPreview | null>(null);
    const [adding, setAdding] = useState(false);
    const [newDate, setNewDate] = useState<Date | undefined>();

    const enabledCount = sessions.filter((session) => session.isEnabled).length;

    const patch = (id: string, changes: Partial<SessionPreview>) =>
        onChange((previous) =>
            previous.map((session) => (session.id === id ? { ...session, ...changes, isModified: true } : session))
        );

    const confirmAdd = () => {
        if (!newDate) {
            toast.error("يرجى اختيار تاريخ الحصة");
            return;
        }
        onAdd(newDate);
        setAdding(false);
        setNewDate(undefined);
    };

    return (
        <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-h5 font-bold">معاينة الحصص</h2>
                    <p className="text-body-sm text-fg-muted">
                        {sessionsLabel(enabledCount)} · يمكنك تعديل أي حصة أو حذفها
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {onRegenerate && (
                        <Button type="button" variant="outline" size="sm" onClick={onRegenerate}>
                            <RefreshCw className="h-4 w-4" />
                            إعادة توليد الحصص
                        </Button>
                    )}
                    <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
                        <Plus className="h-4 w-4" />
                        حصة استثنائية
                    </Button>
                    <Segmented
                        label="طريقة العرض"
                        value={view}
                        onValueChange={(next) => setView(next as typeof view)}
                        options={[
                            { value: "list", label: <List className="h-4 w-4" aria-label="قائمة" /> },
                            { value: "calendar", label: <CalendarDays className="h-4 w-4" aria-label="تقويم" /> },
                        ]}
                        className="h-9 w-24"
                    />
                </div>
            </div>

            {sessions.length === 0 && (
                <EmptyState
                    icon={CalendarDays}
                    title="لا حصص بعد"
                    description="اختر فترة البرنامج وأيام الحصص لتظهر هنا."
                    className="rounded-xl border py-8"
                />
            )}

            {sessions.length > 0 && view === "list" && (
                <ul className="scrollbar-wraper max-h-96 divide-y overflow-y-auto rounded-xl border">
                    {sessions.map((session) => {
                        const label = `${dayOf(session.date).label} ${format(session.date, "dd/MM/yyyy")}`;
                        return (
                            <li key={session.id} className="flex items-center gap-3 px-4 py-2">
                                <Checkbox
                                    checked={session.isEnabled}
                                    onCheckedChange={() => patch(session.id, { isEnabled: !session.isEnabled })}
                                    aria-label={`تضمين حصة ${label}`}
                                />
                                <div
                                    className={cn(
                                        "flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 text-sm",
                                        !session.isEnabled && "text-fg-subtle line-through"
                                    )}
                                >
                                    <span className="font-medium">{label}</span>
                                    <span className="text-fg-muted">
                                        {session.startTime} إلى {session.endTime}
                                    </span>
                                    {session.isExisting && <Badge variant="secondary">موجودة</Badge>}
                                    {session.isModified && <Badge variant="outline">معدّلة</Badge>}
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-9"
                                    aria-label={`تعديل وقت حصة ${label}`}
                                    onClick={() => setEditing(session)}
                                >
                                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-9 text-danger-fg hover:text-danger-fg"
                                    aria-label={`حذف حصة ${label}`}
                                    onClick={() =>
                                        onChange((previous) => previous.filter((item) => item.id !== session.id))
                                    }
                                >
                                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            )}

            {sessions.length > 0 && view === "calendar" && (
                <div className="flex flex-col items-center gap-2 rounded-xl border p-2">
                    <Calendar
                        mode="multiple"
                        selected={sessions.map((session) => session.date)}
                        numberOfMonths={2}
                        defaultMonth={defaultMonth ?? new Date()}
                        modifiers={{
                            off: sessions.filter((session) => !session.isEnabled).map((session) => session.date),
                        }}
                        modifiersClassNames={{ off: "line-through opacity-40" }}
                        onDayClick={(day) => {
                            const session = sessions.find((item) => isSameDay(item.date, day));
                            if (session) {
                                setEditing(session);
                            }
                        }}
                    />
                    <p className="pb-2 text-body-xs text-fg-muted">انقر على يوم حصة لتعديل وقتها.</p>
                </div>
            )}

            <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>تعديل الحصة</DialogTitle>
                        <DialogDescription>
                            {editing && `${dayOf(editing.date).label} ${format(editing.date, "dd/MM/yyyy")}`}
                        </DialogDescription>
                    </DialogHeader>
                    {editing && (
                        <form
                            className="contents"
                            onSubmit={(event) => {
                                event.preventDefault();
                                patch(editing.id, { startTime: editing.startTime, endTime: editing.endTime });
                                setEditing(null);
                            }}
                        >
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="وقت البداية" htmlFor="session_start">
                                    <Input
                                        id="session_start"
                                        type="time"
                                        value={editing.startTime}
                                        onChange={(event) => setEditing({ ...editing, startTime: event.target.value })}
                                    />
                                </Field>
                                <Field label="وقت النهاية" htmlFor="session_end">
                                    <Input
                                        id="session_end"
                                        type="time"
                                        value={editing.endTime}
                                        onChange={(event) => setEditing({ ...editing, endTime: event.target.value })}
                                    />
                                </Field>
                            </div>
                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                                    إلغاء
                                </Button>
                                <Button type="submit">حفظ التعديلات</Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={adding} onOpenChange={setAdding}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>إضافة حصة استثنائية</DialogTitle>
                        <DialogDescription>حصة خارج أيام البرنامج المحددة.</DialogDescription>
                    </DialogHeader>
                    <Field label="تاريخ الحصة" htmlFor="new_session">
                        <DatePicker id="new_session" value={newDate} onValueChange={setNewDate} />
                    </Field>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setAdding(false)}>
                            إلغاء
                        </Button>
                        <Button type="button" onClick={confirmAdd}>
                            إضافة الحصة
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </section>
    );
}
