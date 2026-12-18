import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import { money } from "@/lib/domain";
import { Statistics } from "@/types";
import Figure from "../Figure";

export default function FinancialTotalWidget({ statistics }: { statistics: Statistics }) {
    const { financial } = statistics;

    return (
        <Figure value={money(financial.total_revenue)}>
            <DetailList>
                <DetailRow label="الخصومات">{money(financial.total_discount)}</DetailRow>
                <DetailRow label="الصافي">
                    <span className="font-bold text-success-fg">{money(financial.net_revenue)}</span>
                </DetailRow>
                <DetailRow label="عدد المدفوعات">{String(financial.payment_count)}</DetailRow>
            </DetailList>
        </Figure>
    );
}
