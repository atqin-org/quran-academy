import * as React from "react";
import { Input, type InputProps } from "@/Components/ui/input";

interface DigitsInputProps extends Omit<InputProps, "type" | "value" | "onChange"> {
    value: string | number;
    /** Called with digits only, or an empty string. */
    onValueChange: (value: string) => void;
}

/** Whole-number field without the browser's spinner or scroll-wheel changes. */
const DigitsInput = React.forwardRef<HTMLInputElement, DigitsInputProps>(
    ({ value, onValueChange, ...props }, ref) => (
        <Input
            ref={ref}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={value}
            onChange={(event) => onValueChange(event.target.value.replace(/\D/g, ""))}
            {...props}
        />
    )
);
DigitsInput.displayName = "DigitsInput";

export default DigitsInput;
