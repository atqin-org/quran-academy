import { Statistics } from "@/types";
import BarList from "../BarList";
import WidgetEmpty from "../WidgetEmpty";

export default function StudentsByClubWidget({ statistics }: { statistics: Statistics }) {
    const clubs = statistics.students.by_club;

    if (clubs.length === 0) {
        return <WidgetEmpty />;
    }

    return <BarList items={clubs.map((item) => ({ key: item.club_id, label: item.club_name, value: item.count }))} />;
}
