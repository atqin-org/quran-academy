import { Statistics } from "@/types";
import BarList from "../BarList";
import WidgetEmpty from "../WidgetEmpty";

export default function StudentsByCategoryWidget({ statistics }: { statistics: Statistics }) {
    const categories = statistics.students.by_category;

    if (categories.length === 0) {
        return <WidgetEmpty />;
    }

    return (
        <BarList
            items={categories.map((item) => ({ key: item.category_id, label: item.category_name, value: item.count }))}
        />
    );
}
