import { ChevronDown } from "lucide-react";
import Chip from "@/Components/shared/Chip";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/Components/ui/dropdown-menu";

export interface FilterOption {
    value: string;
    label: string;
    count?: number;
}

interface FilterMenuProps {
    label: string;
    options: FilterOption[];
    selected: string[];
    onChange: (selected: string[]) => void;
}

/** Chip that opens a list to tick. The menu stays open so several values can be picked. */
export default function FilterMenu({ label, options, selected, onChange }: FilterMenuProps) {
    const toggle = (value: string) =>
        onChange(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);

    const only = selected.length === 1 ? options.find((option) => option.value === selected[0]) : undefined;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Chip
                    active={selected.length > 0}
                    count={selected.length > 1 ? selected.length : undefined}
                    className="h-11"
                >
                    {only ? `${label}: ${only.label}` : label}
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                </Chip>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-80 overflow-y-auto">
                {options.map((option) => (
                    <DropdownMenuCheckboxItem
                        key={option.value}
                        checked={selected.includes(option.value)}
                        onSelect={(event) => event.preventDefault()}
                        onCheckedChange={() => toggle(option.value)}
                    >
                        <span className="flex w-full items-center justify-between gap-6">
                            {option.label}
                            {option.count !== undefined && (
                                <span className="text-body-xs text-fg-muted">{option.count}</span>
                            )}
                        </span>
                    </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
