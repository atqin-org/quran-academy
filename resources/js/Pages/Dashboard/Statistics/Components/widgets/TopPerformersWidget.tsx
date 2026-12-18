import { Trophy } from "lucide-react";
import { Statistics } from "@/types";
import RankList from "../RankList";
import WidgetEmpty from "../WidgetEmpty";

export default function TopPerformersWidget({ statistics }: { statistics: Statistics }) {
    const students = statistics.progress.top_performers;

    if (students.length === 0) {
        return <WidgetEmpty icon={Trophy} />;
    }

    return (
        <RankList
            students={students.map((student) => ({
                id: student.id,
                name: student.name,
                value: (
                    <bdi dir="ltr" className="font-display font-bold">
                        {student.total_hizbs}/60 · {student.percentage}%
                    </bdi>
                ),
            }))}
        />
    );
}
