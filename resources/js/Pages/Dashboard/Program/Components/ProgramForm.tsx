import { useEffect, useMemo, useState } from "react";
import { Head, Link, router, usePage } from "@inertiajs/react";
import axios from "axios";
import { addDays, format, isBefore, isSameDay, parseISO } from "date-fns";
import { arDZ } from "date-fns/locale";
import { CalendarDays, Loader2 } from "lucide-react";
import { DateRange } from "react-day-picker";
import { toast } from "sonner";
import Banner from "@/Components/shared/Banner";
import Chip from "@/Components/shared/Chip";
import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import Field from "@/Components/shared/Field";
import PageHeader from "@/Components/shared/PageHeader";
import Stepper from "@/Components/shared/Stepper";
import { Button } from "@/Components/ui/button";
import { Calendar } from "@/Components/ui/calendar";
import { Input } from "@/Components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/Components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { sessionsLabel } from "@/lib/domain";
import { AccessMap, categoriesForClub, cn } from "@/lib/utils";
import { TUser } from "@/types";
import { DAYS_OF_WEEK, dayKey, dayLabel, dayOf } from "./days";
import SessionsEditor, { type SessionPreview } from "./SessionsEditor";

interface Named {
    id: number;
    name: string;
}

interface Group extends Named {
    students_count: number;
}

export interface ProgramFormOptions extends Record<string, unknown> {
    subjects: Named[];
    clubs: Named[];
    categories: (Named & { display_name: string })[];
    accessMap?: AccessMap;
}

export interface EditableProgram {
    id: number;
    name: string;
    subject_id: number;
    club_id: number;
    category_id: number;
    group_id: number | null;
    days_of_week: { value: string; label: string }[];
    start_date: string;
    end_date: string;
    sessions: {
        id: number;
        date: string;
        start_time: string | null;
        end_time: string | null;
        status: string;
    }[];
}

interface ProgramFormProps extends ProgramFormOptions {
    user: TUser;
    /** Given when editing an existing program. */
    program?: EditableProgram;
}

const STEPS = ["معلومات البرنامج", "الجدول الزمني", "معاينة وتأكيد"];
const ALL_STUDENTS = "all";
const DEFAULT_START = "08:00";
const DEFAULT_END = "10:00";

function existingSessions(program?: EditableProgram): SessionPreview[] {
    return (program?.sessions ?? []).map((session) => {
        const date = parseISO(session.date);
        return {
            id: `existing-${session.id}`,
            date,
            startTime: session.start_time || DEFAULT_START,
            endTime: session.end_time || DEFAULT_END,
            isEnabled: true,
            isModified: false,
            isExisting: true,
        };
    });
}

export default function ProgramForm({ user, program, subjects, clubs, categories, accessMap }: ProgramFormProps) {
    const isEdit = program !== undefined;
    const errors = usePage().props.errors as Record<string, string>;

    const [step, setStep] = useState(0);
    const [info, setInfo] = useState({
        name: program?.name ?? "",
        subject_id: program?.subject_id?.toString() ?? "",
        club_id: program?.club_id?.toString() ?? "",
        category_id: program?.category_id?.toString() ?? "",
        group_id: program?.group_id?.toString() ?? ALL_STUDENTS,
    });
    const [groups, setGroups] = useState<Group[]>([]);
    /** The user is limited to these groups of the class, so the program must be for one of them. */
    const [groupRequired, setGroupRequired] = useState(false);
    const [dateRange, setDateRange] = useState<DateRange | undefined>(() =>
        program?.start_date && program?.end_date
            ? { from: parseISO(program.start_date), to: parseISO(program.end_date) }
            : undefined
    );
    const [selectedDays, setSelectedDays] = useState<string[]>(
        () => program?.days_of_week?.map((day) => dayKey(day.value)) ?? []
    );
    const [sessions, setSessions] = useState<SessionPreview[]>(() => existingSessions(program));
    const [defaultStartTime, setDefaultStartTime] = useState(() => sessions[0]?.startTime ?? DEFAULT_START);
    const [defaultEndTime, setDefaultEndTime] = useState(() => sessions[0]?.endTime ?? DEFAULT_END);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const set = (key: keyof typeof info, value: string) => setInfo((previous) => ({ ...previous, [key]: value }));

    useEffect(() => {
        if (!info.club_id || !info.category_id) {
            setGroups([]);
            setGroupRequired(false);
            return;
        }

        let current = true;
        axios
            .get(route("groups.index"), { params: { club_id: info.club_id, category_id: info.category_id } })
            .then(({ data }) => ({ loaded: (data.groups ?? []) as Group[], restricted: data.restricted === true }))
            .catch(() => ({ loaded: [] as Group[], restricted: false }))
            .then(({ loaded, restricted }) => {
                if (!current) {
                    return;
                }
                setGroups(loaded);
                setGroupRequired(restricted);
                // A group of another club or category no longer applies.
                setInfo((previous) =>
                    loaded.some((group) => String(group.id) === previous.group_id)
                        ? previous
                        : {
                              ...previous,
                              group_id: restricted && loaded.length > 0 ? String(loaded[0].id) : ALL_STUDENTS,
                          }
                );
            });

        return () => {
            current = false;
        };
    }, [info.club_id, info.category_id]);

    const generateSessions = (range: DateRange | undefined, days: string[]) => {
        if (!range?.from || !range?.to || days.length === 0) {
            if (!isEdit) {
                setSessions([]);
            }
            return;
        }

        const { from, to } = range;
        setSessions((previous) => {
            const next: SessionPreview[] = [];
            for (let date = from; isBefore(date, to) || isSameDay(date, to); date = addDays(date, 1)) {
                if (!days.includes(dayOf(date).value)) {
                    continue;
                }
                // Keep a day that is already planned, with its changes.
                next.push(
                    previous.find((session) => isSameDay(session.date, date)) ?? {
                        id: `session-${format(date, "yyyy-MM-dd")}`,
                        date,
                        startTime: defaultStartTime,
                        endTime: defaultEndTime,
                        isEnabled: true,
                        isModified: false,
                    }
                );
            }
            return next;
        });
    };

    const changeRange = (range: DateRange | undefined) => {
        setDateRange(range);
        generateSessions(range, selectedDays);
    };

    const toggleDay = (value: string) => {
        const days = selectedDays.includes(value)
            ? selectedDays.filter((day) => day !== value)
            : [...selectedDays, value];
        setSelectedDays(days);
        generateSessions(dateRange, days);
    };

    const addSession = (date: Date): boolean => {
        if (sessions.some((session) => isSameDay(session.date, date))) {
            toast.error("توجد حصة بالفعل في هذا التاريخ");
            return false;
        }
        setSessions((previous) =>
            [
                ...previous,
                {
                    id: `custom-${Date.now()}`,
                    date,
                    startTime: defaultStartTime,
                    endTime: defaultEndTime,
                    isEnabled: true,
                    isModified: true,
                },
            ].sort((a, b) => a.date.getTime() - b.date.getTime())
        );
        toast.success("تم إضافة الحصة الاستثنائية");
        return true;
    };

    const enabledSessions = useMemo(() => sessions.filter((session) => session.isEnabled), [sessions]);
    const infoComplete = Boolean(info.name && info.subject_id && info.club_id && info.category_id);
    const scheduleComplete = Boolean(
        dateRange?.from && dateRange?.to && selectedDays.length > 0 && enabledSessions.length > 0
    );

    const submit = () => {
        const payload = {
            name: info.name,
            subject_id: info.subject_id,
            club_id: info.club_id,
            category_id: info.category_id,
            group_id: info.group_id === ALL_STUDENTS ? null : info.group_id,
            days_of_week: selectedDays.map((day) => ({ value: day, label: dayLabel(day) })),
            start_date: dateRange?.from ? format(dateRange.from, "yyyy-MM-dd") : "",
            end_date: dateRange?.to ? format(dateRange.to, "yyyy-MM-dd") : "",
            sessions: enabledSessions.map((session) => ({
                date: format(session.date, "yyyy-MM-dd"),
                start_time: session.startTime,
                end_time: session.endTime,
            })),
        };

        setIsSubmitting(true);
        router.post(isEdit ? route("programs.update", program.id) : route("programs.store"), payload, {
            onFinish: () => setIsSubmitting(false),
        });
    };

    const title = isEdit ? "تعديل البرنامج" : "برنامج جديد";
    const nameOf = (list: Named[], id: string) => list.find((item) => String(item.id) === id)?.name;
    const category = categories.find((item) => String(item.id) === info.category_id);
    const groupName = nameOf(groups, info.group_id);
    const period = dateRange?.from && dateRange?.to;
    const errorMessages = Object.values(errors ?? {});

    return (
        <DashboardLayout user={user}>
            <Head title={title} />
            <PageHeader
                title={title}
                description={`الخطوة ${step + 1} من 3 · ${STEPS[step]}`}
                breadcrumbs={[
                    { label: "البرامج", href: route("programs.index") },
                    ...(isEdit ? [{ label: program.name, href: route("programs.show", program.id) }] : []),
                ]}
            />

            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 rounded-2xl border p-4 sm:p-6">
                <Stepper steps={STEPS} current={step} onStepClick={setStep} />

                {errorMessages.length > 0 && (
                    <Banner tone="danger" title="تعذّر حفظ البرنامج">
                        {errorMessages.join(" · ")}
                    </Banner>
                )}

                {step === 0 && (
                    <>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field label="اسم البرنامج" htmlFor="name" error={errors.name} className="sm:col-span-2">
                                <Input
                                    id="name"
                                    value={info.name}
                                    onChange={(event) => set("name", event.target.value)}
                                    placeholder="مثال: برنامج الشتاء"
                                    aria-invalid={!!errors.name}
                                />
                            </Field>
                            <Field label="المادة" htmlFor="subject" error={errors.subject_id}>
                                <Select value={info.subject_id} onValueChange={(value) => set("subject_id", value)}>
                                    <SelectTrigger id="subject">
                                        <SelectValue placeholder="اختر المادة" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {subjects.map((subject) => (
                                            <SelectItem key={subject.id} value={String(subject.id)}>
                                                {subject.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field label="النادي" htmlFor="club" error={errors.club_id}>
                                <Select value={info.club_id} onValueChange={(value) => set("club_id", value)}>
                                    <SelectTrigger id="club">
                                        <SelectValue placeholder="اختر النادي" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {clubs.map((club) => (
                                            <SelectItem key={club.id} value={String(club.id)}>
                                                {club.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <Field label="الفئة" htmlFor="category" error={errors.category_id}>
                                <Select value={info.category_id} onValueChange={(value) => set("category_id", value)}>
                                    <SelectTrigger id="category">
                                        <SelectValue placeholder="اختر الفئة" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {categoriesForClub(categories, accessMap, info.club_id).map((item) => (
                                            <SelectItem key={item.id} value={String(item.id)}>
                                                {item.display_name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                            {groups.length > 0 && (
                                <Field
                                    label={groupRequired ? "الفوج" : "الفوج (اختياري)"}
                                    htmlFor="group"
                                    hint={
                                        groupRequired
                                            ? undefined
                                            : "اترك «جميع الطلاب» ليشمل البرنامج كل طلاب الفئة."
                                    }
                                    error={errors.group_id}
                                >
                                    <Select value={info.group_id} onValueChange={(value) => set("group_id", value)}>
                                        <SelectTrigger id="group">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {!groupRequired && (
                                                <SelectItem value={ALL_STUDENTS}>جميع الطلاب</SelectItem>
                                            )}
                                            {groups.map((group) => (
                                                <SelectItem key={group.id} value={String(group.id)}>
                                                    فوج {group.name} ({group.students_count} طالب)
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                            )}
                        </div>
                        <div className="flex justify-end gap-2">
                            <Button variant="ghost" asChild>
                                <Link href={isEdit ? route("programs.show", program.id) : route("programs.index")}>
                                    إلغاء
                                </Link>
                            </Button>
                            <Button onClick={() => setStep(1)} disabled={!infoComplete}>
                                التالي
                            </Button>
                        </div>
                    </>
                )}

                {step === 1 && (
                    <>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field label="فترة البرنامج" htmlFor="period" className="sm:col-span-2">
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            id="period"
                                            variant="outline"
                                            className={cn(
                                                "w-full justify-between px-3 font-normal",
                                                !dateRange?.from && "text-fg-subtle"
                                            )}
                                        >
                                            {dateRange?.from
                                                ? `${format(dateRange.from, "dd/MM/yyyy")}${
                                                      dateRange.to ? ` إلى ${format(dateRange.to, "dd/MM/yyyy")}` : ""
                                                  }`
                                                : "اختر تاريخ البداية ثم النهاية"}
                                            <CalendarDays className="h-4 w-4 text-fg-muted" strokeWidth={1.75} />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent
                                        className="max-h-[70svh] w-auto overflow-y-auto p-0"
                                        align="start"
                                    >
                                        <Calendar
                                            autoFocus
                                            mode="range"
                                            defaultMonth={dateRange?.from}
                                            selected={dateRange}
                                            onSelect={changeRange}
                                            numberOfMonths={2}
                                        />
                                    </PopoverContent>
                                </Popover>
                            </Field>
                            <div className="flex flex-col gap-2 sm:col-span-2">
                                <span id="days-label" className="text-body-sm font-medium">
                                    أيام الحصص
                                </span>
                                <div role="group" aria-labelledby="days-label" className="flex flex-wrap gap-2">
                                    {DAYS_OF_WEEK.map((day) => (
                                        <Chip
                                            key={day.value}
                                            active={selectedDays.includes(day.value)}
                                            onClick={() => toggleDay(day.value)}
                                        >
                                            {day.label}
                                        </Chip>
                                    ))}
                                </div>
                            </div>
                            <Field label="وقت البداية الافتراضي" htmlFor="start_time" hint="يُستعمل للحصص التي تُضاف بعده.">
                                <Input
                                    id="start_time"
                                    type="time"
                                    value={defaultStartTime}
                                    onChange={(event) => setDefaultStartTime(event.target.value)}
                                />
                            </Field>
                            <Field label="وقت النهاية الافتراضي" htmlFor="end_time">
                                <Input
                                    id="end_time"
                                    type="time"
                                    value={defaultEndTime}
                                    onChange={(event) => setDefaultEndTime(event.target.value)}
                                />
                            </Field>
                        </div>

                        {period && selectedDays.length > 0 && (
                            <p className="rounded-lg bg-subtle px-4 py-3 text-body-sm text-fg-secondary">
                                {selectedDays.length === 1 && "يوم واحد في الأسبوع"}
                                {selectedDays.length === 2 && "يومان في الأسبوع"}
                                {selectedDays.length > 2 && `${selectedDays.length} أيام في الأسبوع`} من{" "}
                                {format(dateRange.from!, "dd MMMM", { locale: arDZ })} إلى{" "}
                                {format(dateRange.to!, "dd MMMM", { locale: arDZ })} ·{" "}
                                {sessionsLabel(enabledSessions.length)}
                            </p>
                        )}

                        <SessionsEditor
                            sessions={sessions}
                            onChange={setSessions}
                            onAdd={addSession}
                            onRegenerate={isEdit ? () => generateSessions(dateRange, selectedDays) : undefined}
                            defaultMonth={dateRange?.from}
                        />

                        <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setStep(0)}>
                                السابق
                            </Button>
                            <Button onClick={() => setStep(2)} disabled={!scheduleComplete}>
                                التالي
                            </Button>
                        </div>
                    </>
                )}

                {step === 2 && (
                    <>
                        <div className="grid gap-4 md:grid-cols-2">
                            <section className="flex flex-col gap-4 rounded-xl bg-subtle p-5">
                                <h2 className="text-h5 font-bold">معلومات البرنامج</h2>
                                <DetailList>
                                    <DetailRow label="اسم البرنامج">{info.name}</DetailRow>
                                    <DetailRow label="المادة">{nameOf(subjects, info.subject_id)}</DetailRow>
                                    <DetailRow label="النادي">{nameOf(clubs, info.club_id)}</DetailRow>
                                    <DetailRow label="الفئة">{category?.display_name}</DetailRow>
                                    <DetailRow label="الفوج">
                                        {groupName ? `فوج ${groupName}` : "جميع الطلاب"}
                                    </DetailRow>
                                </DetailList>
                            </section>
                            <section className="flex flex-col gap-4 rounded-xl bg-subtle p-5">
                                <h2 className="text-h5 font-bold">الجدول الزمني</h2>
                                <DetailList>
                                    <DetailRow label="المدة">
                                        {period &&
                                            `${format(dateRange.from!, "dd/MM/yyyy")} إلى ${format(dateRange.to!, "dd/MM/yyyy")}`}
                                    </DetailRow>
                                    <DetailRow label="الأيام">{selectedDays.map(dayLabel).join("، ")}</DetailRow>
                                    <DetailRow label="عدد الحصص">{sessionsLabel(enabledSessions.length)}</DetailRow>
                                </DetailList>
                            </section>
                        </div>

                        <section className="flex flex-col gap-3">
                            <h2 className="text-h5 font-bold">قائمة الحصص</h2>
                            <ol className="scrollbar-wraper max-h-80 divide-y overflow-y-auto rounded-xl border">
                                {enabledSessions.map((session, index) => (
                                    <li key={session.id} className="flex items-center gap-4 px-4 py-2.5 text-sm">
                                        <span className="w-8 shrink-0 text-fg-muted">{index + 1}</span>
                                        <span className="flex-1 font-medium">
                                            {dayOf(session.date).label} {format(session.date, "dd/MM/yyyy")}
                                        </span>
                                        <span className="text-fg-secondary">
                                            {session.startTime} إلى {session.endTime}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        </section>

                        <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={() => setStep(1)} disabled={isSubmitting}>
                                السابق
                            </Button>
                            <Button onClick={submit} disabled={isSubmitting}>
                                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                                {isSubmitting ? "جارٍ الحفظ..." : isEdit ? "حفظ التعديلات" : "حفظ البرنامج"}
                            </Button>
                        </div>
                    </>
                )}
            </div>
        </DashboardLayout>
    );
}
