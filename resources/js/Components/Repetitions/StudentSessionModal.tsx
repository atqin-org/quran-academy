import { useEffect, useState } from "react";
import Segmented from "@/Components/shared/Segmented";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/Components/ui/dialog";
import MemorizationForm from "./MemorizationForm";
import RepetitionsForm from "./RepetitionsForm";
import type {
    AttendeeOption,
    CurrentUserOption,
    HizbOption,
    IncomingRepetitionSection,
    Rating,
    ThomanOption,
} from "./types";

type Tab = "memorization" | "repetitions";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    defaultTab: Tab;
    sessionId: number;
    student: {
        id: number;
        first_name: string;
        last_name: string;
        attendance_status: string;
        hizb_id: number | null;
        thoman_id: number | null;
        memorization_rating: Rating | null;
        memorization_remark: string | null;
        last_hizb_ascending: number | null;
        last_hizb_descending: number | null;
        repetitions: IncomingRepetitionSection[];
    };
    ahzab: HizbOption[];
    athman: ThomanOption[];
    attendees: AttendeeOption[];
    currentUser: CurrentUserOption;
    onSaved: () => void;
}

export default function StudentSessionModal({
    open,
    onOpenChange,
    defaultTab,
    sessionId,
    student,
    ahzab,
    athman,
    attendees,
    currentUser,
    onSaved,
}: Props) {
    const [tab, setTab] = useState<Tab>(defaultTab);

    useEffect(() => {
        if (open) {
            setTab(defaultTab);
        }
    }, [open, defaultTab]);

    const close = () => onOpenChange(false);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[92vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
                <DialogHeader className="px-6 pb-4 pt-6">
                    <DialogTitle>تسجيل الحفظ والتكرار</DialogTitle>
                    <DialogDescription>
                        {student.first_name} {student.last_name} · الجلسة {sessionId}
                    </DialogDescription>
                </DialogHeader>
                <div className="px-6 pb-1">
                    <Segmented<Tab>
                        label="نوع التسجيل"
                        value={tab}
                        onValueChange={setTab}
                        options={[
                            { value: "memorization", label: "حفظ" },
                            { value: "repetitions", label: "تكرار" },
                        ]}
                    />
                </div>
                <div className="scrollbar-wraper min-h-0 flex-1 overflow-y-auto">
                    {tab === "memorization" ? (
                        <MemorizationForm
                            sessionId={sessionId}
                            studentId={student.id}
                            initial={{
                                status: student.attendance_status,
                                hizb_id: student.hizb_id,
                                thoman_id: student.thoman_id,
                                memorization_rating: student.memorization_rating,
                                memorization_remark: student.memorization_remark,
                            }}
                            ahzab={ahzab}
                            athman={athman}
                            onSaved={onSaved}
                            onCancel={close}
                        />
                    ) : (
                        <RepetitionsForm
                            sessionId={sessionId}
                            studentId={student.id}
                            initialSections={student.repetitions}
                            ahzab={ahzab}
                            athman={athman}
                            attendees={attendees}
                            currentUser={currentUser}
                            lastHizbAscending={student.last_hizb_ascending}
                            lastHizbDescending={student.last_hizb_descending}
                            onSaved={onSaved}
                            onCancel={close}
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
