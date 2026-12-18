import { UserCheck } from "lucide-react";
import { Badge } from "@/Components/ui/badge";
import { Statistics } from "@/types";
import RankList from "../RankList";
import WidgetEmpty from "../WidgetEmpty";

export default function MostAbsentWidget({ statistics }: { statistics: Statistics }) {
    const students = statistics.attendance.most_absent;

    if (students.length === 0) {
        return <WidgetEmpty icon={UserCheck} text="لا توجد غيابات" />;
    }

    return (
        <RankList
            accent="danger"
            students={students.map((student) => ({
                id: student.id,
                name: student.name,
                value: (
                    <Badge variant={student.absent_count > 5 ? "destructive" : "secondary"}>
                        {student.absent_count} غياب
                    </Badge>
                ),
            }))}
        />
    );
}
