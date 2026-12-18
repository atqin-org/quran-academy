import { Circle, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
    password: string;
    confirmation: string;
    showConfirmation?: boolean;
}

const rules = [
    { label: "8 خانات على الأقل", test: (password: string) => password.length >= 8 },
    { label: "حرف صغير (a-z)", test: (password: string) => /[a-z]/.test(password) },
    { label: "حرف كبير (A-Z)", test: (password: string) => /[A-Z]/.test(password) },
    { label: "رقم (0-9)", test: (password: string) => /\d/.test(password) },
    { label: "رمز خاص (مثل ! @ # $)", test: (password: string) => /[^A-Za-z0-9]/.test(password) },
];

/** Indexed by the number of rules met. */
const LEVELS = [
    { label: "ضعيفة جدا", bar: "bg-danger", text: "text-danger-fg" },
    { label: "ضعيفة", bar: "bg-danger", text: "text-danger-fg" },
    { label: "متوسطة", bar: "bg-warning", text: "text-warning-fg" },
    { label: "جيدة", bar: "bg-warning", text: "text-warning-fg" },
    { label: "قوية", bar: "bg-success", text: "text-success-fg" },
    { label: "قوية جدا", bar: "bg-success", text: "text-success-fg" },
];

export default function PasswordStrength({ password, confirmation, showConfirmation = true }: Props) {
    const checks = rules.map((rule) => ({ label: rule.label, passed: rule.test(password) }));
    const score = password === "" ? 0 : checks.filter((check) => check.passed).length;
    const level = LEVELS[score];

    if (showConfirmation) {
        checks.push({ label: "تطابق التأكيد", passed: password !== "" && password === confirmation });
    }

    return (
        <div className="flex flex-col gap-3">
            <div>
                <div className="flex gap-1" aria-hidden>
                    {rules.map((rule, index) => (
                        <div
                            key={rule.label}
                            className={cn(
                                "h-1 flex-1 rounded-full transition-colors",
                                index < score ? level.bar : "bg-progress-track"
                            )}
                        />
                    ))}
                </div>
                <p className="mt-2 text-body-xs text-fg-muted">
                    قوة كلمة السر: <span className={cn("font-medium", level.text)}>{level.label}</span>
                </p>
            </div>
            <ul className="flex flex-col gap-1">
                {checks.map(({ label, passed }) => {
                    const Icon = passed ? CircleCheck : Circle;
                    return (
                        <li
                            key={label}
                            className={cn(
                                "flex items-center gap-2 text-body-xs",
                                passed ? "text-foreground" : "text-fg-muted"
                            )}
                        >
                            <Icon
                                className={cn("h-3.5 w-3.5", passed && "text-success-fg")}
                                strokeWidth={2}
                                aria-label={passed ? "محقق" : "غير محقق"}
                            />
                            {label}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export function isPasswordValid(password: string, confirmation: string): boolean {
    return password !== "" && password === confirmation && rules.every((rule) => rule.test(password));
}
