import { DetailList, DetailRow } from "@/Components/shared/DetailList";
import { Badge } from "@/Components/ui/badge";
import { BALANCE, balanceTone, money, sessionsLabel } from "@/lib/domain";
import { cn } from "@/lib/utils";

interface BalanceCardProps {
    credit: number;
    /** Monthly fee; 0 means the student is exempt. */
    subscription: number | string;
    sessionsPerMonth?: number;
    lastPayment?: string | null;
}

export default function BalanceCard({ credit, subscription, sessionsPerMonth, lastPayment }: BalanceCardProps) {
    const tone = balanceTone(credit, subscription);
    const { label, text, bar } = BALANCE[tone];
    const share = sessionsPerMonth ? Math.min(100, Math.max(0, (credit / sessionsPerMonth) * 100)) : null;
    const remaining = credit > 0 ? `متبقٍّ: ${sessionsLabel(credit)}` : "لا رصيد متبقٍّ";

    return (
        <section className="flex flex-col gap-4 rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-h5 font-medium">رصيد الحصص</h2>
                <Badge dot variant="secondary" className={text}>
                    {label}
                </Badge>
            </div>
            {tone === "exempt" ? (
                <p className="text-body-md text-fg-secondary">الطالب معفى: يحضر دون خصم من الرصيد.</p>
            ) : (
                <>
                    <div className="flex items-center gap-3">
                        <span dir="ltr" className={cn("font-display text-num-xl font-bold", text)}>
                            {credit}
                        </span>
                        <div>
                            <div className="text-sm font-semibold">
                                {credit < 0 ? `${sessionsLabel(credit)} مستحقة` : remaining}
                            </div>
                            {sessionsPerMonth !== undefined && (
                                <div className="text-body-xs text-fg-muted">
                                    {sessionsLabel(sessionsPerMonth)} في الشهر
                                </div>
                            )}
                        </div>
                    </div>
                    {share !== null && (
                        <div className="h-1.5 overflow-hidden rounded-full bg-progress-track">
                            <div className={cn("h-full rounded-full", bar)} style={{ width: `${share}%` }} />
                        </div>
                    )}
                </>
            )}
            <DetailList>
                <DetailRow label="الاشتراك الشهري">{money(subscription)}</DetailRow>
                {lastPayment && <DetailRow label="آخر دفعة">{lastPayment}</DetailRow>}
            </DetailList>
        </section>
    );
}
