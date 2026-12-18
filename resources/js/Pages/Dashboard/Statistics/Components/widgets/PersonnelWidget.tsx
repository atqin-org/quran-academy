import { Briefcase, GraduationCap, Shield, UserCog, Users, type LucideIcon } from "lucide-react";
import StatCard from "@/Components/shared/StatCard";
import { roleLabel } from "@/lib/domain";
import { Statistics } from "@/types";

const ROLE_ICON: Record<string, LucideIcon> = {
    admin: Shield,
    moderator: UserCog,
    staff: Briefcase,
    teacher: GraduationCap,
};

export default function PersonnelWidget({ statistics }: { statistics: Statistics }) {
    const { personnel } = statistics;

    return (
        <div className="flex flex-col gap-2">
            <p className="text-body-sm text-fg-muted">إجمالي الموظفين: {personnel.total}</p>
            <div className="grid grid-cols-2 gap-2">
                {personnel.by_role.map((item) => (
                    <StatCard
                        key={item.role}
                        className="gap-0 px-3 py-2"
                        icon={ROLE_ICON[item.role] ?? Users}
                        accent="info"
                        label={roleLabel(item.role)}
                        value={item.count}
                    />
                ))}
            </div>
        </div>
    );
}
