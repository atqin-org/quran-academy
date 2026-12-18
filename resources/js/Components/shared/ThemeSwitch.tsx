import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import Segmented from "@/Components/shared/Segmented";

const OPTIONS = [
    { value: "light", label: "فاتح", icon: Sun },
    { value: "dark", label: "داكن", icon: Moon },
    { value: "system", label: "تلقائي", icon: Monitor },
].map(({ value, label, icon: Icon }) => ({
    value,
    label: (
        <>
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {label}
        </>
    ),
}));

/** Light, dark, or "تلقائي", which follows the device. The choice is kept in this browser. */
export default function ThemeSwitch({ className = "h-10" }: { className?: string }) {
    const { theme = "system", setTheme } = useTheme();

    return (
        <Segmented
            label="مظهر الواجهة"
            value={theme}
            onValueChange={setTheme}
            options={OPTIONS}
            className={className}
        />
    );
}
