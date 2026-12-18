import { money } from "@/lib/domain";
import { Statistics } from "@/types";
import BarList from "../BarList";
import WidgetEmpty from "../WidgetEmpty";

export default function RevenueByClubWidget({ statistics }: { statistics: Statistics }) {
    const clubs = statistics.financial.by_club;

    if (clubs.length === 0) {
        return <WidgetEmpty />;
    }

    return (
        <BarList
            format={money}
            accent="success"
            items={clubs.map((club) => ({ key: club.club_id, label: club.club_name, value: Number(club.total) }))}
        />
    );
}
