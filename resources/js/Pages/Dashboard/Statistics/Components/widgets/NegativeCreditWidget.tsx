import { Wallet } from "lucide-react";
import { Badge } from "@/Components/ui/badge";
import { sessionsLabel } from "@/lib/domain";
import { Statistics } from "@/types";
import RankList from "../RankList";
import WidgetEmpty from "../WidgetEmpty";

export default function NegativeCreditWidget({ statistics }: { statistics: Statistics }) {
    const { negative_credit: students, negative_credit_count: count } = statistics.students;

    if (students.length === 0) {
        return <WidgetEmpty icon={Wallet} text="لا يوجد طلاب برصيد سالب" />;
    }

    return (
        <>
            <p className="text-body-sm text-fg-muted">{count} طالب برصيد سالب</p>
            <RankList
                accent="danger"
                students={students.map((student) => ({
                    id: student.id,
                    name: student.name,
                    value: <Badge variant="destructive">مستحق {sessionsLabel(student.credit)}</Badge>,
                }))}
            />
        </>
    );
}
