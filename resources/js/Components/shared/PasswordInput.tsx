import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input, type InputProps } from "@/Components/ui/input";
import { cn } from "@/lib/utils";

/** Password field with a button that shows what was typed. */
const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(({ className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    const Icon = visible ? EyeOff : Eye;

    return (
        <div className="relative">
            <Input ref={ref} type={visible ? "text" : "password"} className={cn("pe-12", className)} {...props} />
            <button
                type="button"
                onClick={() => setVisible((value) => !value)}
                aria-label={visible ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
                className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-lg text-fg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
            </button>
        </div>
    );
});
PasswordInput.displayName = "PasswordInput";

export default PasswordInput;
