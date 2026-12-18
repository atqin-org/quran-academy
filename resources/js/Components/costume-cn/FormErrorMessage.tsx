import { FieldError, Merge } from "react-hook-form";

interface FormErrorMessageProps {
    formStateErrors?: FieldError | Merge<FieldError, (FieldError | undefined)[]>;
    errors?: string;
}

export default function FormErrorMessage({ formStateErrors, errors }: FormErrorMessageProps) {
    const messages = [
        ...(Array.isArray(formStateErrors)
            ? formStateErrors.map((error: FieldError | undefined) => error?.message)
            : [formStateErrors?.message as string | undefined]),
        errors,
    ].filter(Boolean);

    if (messages.length === 0) {
        return null;
    }

    return (
        <div role="alert" className="mt-1 text-body-xs text-danger-fg">
            {messages.map((message) => (
                <p key={message}>{message}</p>
            ))}
        </div>
    );
}
