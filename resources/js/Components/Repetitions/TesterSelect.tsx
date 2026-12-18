import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/Components/ui/select";
import { cn } from "@/lib/utils";
import type { AttendeeOption, CurrentUserOption } from "./types";

interface TesterValue {
    tester_user_id: number | null;
    tester_student_id: number | null;
}

interface Props {
    value: TesterValue;
    onChange: (next: TesterValue) => void;
    currentUser: CurrentUserOption;
    attendees: AttendeeOption[];
    excludeStudentId: number;
    disabled?: boolean;
}

/** Options are `u:<user id>` for the signed-in user and `s:<student id>` for a classmate. */
function encode({ tester_user_id, tester_student_id }: TesterValue): string {
    if (tester_user_id !== null) {
        return `u:${tester_user_id}`;
    }
    return tester_student_id !== null ? `s:${tester_student_id}` : "";
}

function decode(value: string): TesterValue {
    const id = Number(value.slice(2));
    return {
        tester_user_id: value.startsWith("u:") ? id : null,
        tester_student_id: value.startsWith("s:") ? id : null,
    };
}

export default function TesterSelect({
    value,
    onChange,
    currentUser,
    attendees,
    excludeStudentId,
    disabled,
}: Props) {
    const classmates = attendees.filter((attendee) => attendee.id !== excludeStudentId);

    return (
        <Select value={encode(value)} onValueChange={(next) => onChange(decode(next))} disabled={disabled}>
            <SelectTrigger aria-label="المستظهر">
                <SelectValue placeholder="من استمع للتكرار؟" />
            </SelectTrigger>
            <SelectContent>
                <SelectGroup>
                    <SelectLabel>المسؤول</SelectLabel>
                    <SelectItem value={`u:${currentUser.id}`}>{currentUser.name} · مشرف</SelectItem>
                </SelectGroup>
                {classmates.length > 0 && (
                    <SelectGroup>
                        <SelectLabel>طلاب الحصة</SelectLabel>
                        {classmates.map((student) => (
                            <SelectItem key={student.id} value={`s:${student.id}`}>
                                <span className={cn(student.is_deleted && "text-fg-muted line-through")}>
                                    {student.first_name} {student.last_name} · طالب
                                </span>
                            </SelectItem>
                        ))}
                    </SelectGroup>
                )}
            </SelectContent>
        </Select>
    );
}
