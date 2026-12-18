import { UserPlus } from "lucide-react";
import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import { Statistics } from "@/types";
import Figure from "../Figure";

const GENDER_LABEL: Record<string, string> = { male: "ذكور", female: "إناث" };

export default function StudentCountWidget({ statistics }: { statistics: Statistics }) {
    const { students } = statistics;

    return (
        <Figure value={students.total}>
            <DetailList>
                {students.by_gender.map((item) => (
                    <DetailRow key={item.gender} label={GENDER_LABEL[item.gender] ?? item.label}>
                        {String(item.count)}
                    </DetailRow>
                ))}
            </DetailList>
            {students.new_registrations > 0 && (
                <p className="flex items-center gap-2 text-body-sm text-success-fg">
                    <UserPlus className="h-4 w-4" aria-hidden />
                    تسجيلات جديدة: {students.new_registrations}
                </p>
            )}
        </Figure>
    );
}
