import Field from "@/Components/shared/Field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Components/ui/select";
import { type Group, groupOption } from "./types";

interface GroupSelectProps {
    id: string;
    label: string;
    groups: Group[];
    value: string;
    onValueChange: (value: string) => void;
}

export default function GroupSelect({ id, label, groups, value, onValueChange }: GroupSelectProps) {
    return (
        <Field label={label} htmlFor={id}>
            <Select value={value} onValueChange={onValueChange}>
                <SelectTrigger id={id}>
                    <SelectValue placeholder="اختر الفوج" />
                </SelectTrigger>
                <SelectContent>
                    {groups.map((group) => (
                        <SelectItem key={group.id} value={String(group.id)}>
                            {groupOption(group)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </Field>
    );
}
