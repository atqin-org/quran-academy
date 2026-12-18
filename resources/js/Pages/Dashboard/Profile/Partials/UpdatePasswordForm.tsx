import { FormEventHandler, useRef } from "react";
import { useForm } from "@inertiajs/react";
import PasswordStrength, { isPasswordValid } from "@/Components/PasswordStrength";
import Field from "@/Components/shared/Field";
import PasswordInput from "@/Components/shared/PasswordInput";
import SectionCard from "@/Components/shared/SectionCard";
import { Button } from "@/Components/ui/button";

export default function UpdatePasswordForm() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);

    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
        current_password: "",
        password: "",
        password_confirmation: "",
    });

    const isValid =
        data.current_password.length > 0 && isPasswordValid(data.password, data.password_confirmation);

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        put(route("password.update"), {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (messages) => {
                if (messages.password) {
                    reset("password", "password_confirmation");
                    passwordInput.current?.focus();
                }
                if (messages.current_password) {
                    reset("current_password");
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <SectionCard
            title="تغيير كلمة السر"
            description="استعمل كلمة سر طويلة وعشوائية لا تستعملها في حساب آخر."
            className="max-w-2xl"
        >
            <form onSubmit={submit} className="flex flex-col gap-5">
                <Field label="كلمة السر الحالية" htmlFor="current_password" error={errors.current_password}>
                    <PasswordInput
                        id="current_password"
                        ref={currentPasswordInput}
                        value={data.current_password}
                        onChange={(event) => setData("current_password", event.target.value)}
                        autoComplete="current-password"
                        aria-invalid={!!errors.current_password}
                    />
                </Field>
                <Field label="كلمة السر الجديدة" htmlFor="password" error={errors.password}>
                    <PasswordInput
                        id="password"
                        ref={passwordInput}
                        value={data.password}
                        onChange={(event) => setData("password", event.target.value)}
                        autoComplete="new-password"
                        aria-invalid={!!errors.password}
                    />
                </Field>
                <Field
                    label="تأكيد كلمة السر الجديدة"
                    htmlFor="password_confirmation"
                    error={errors.password_confirmation}
                >
                    <PasswordInput
                        id="password_confirmation"
                        value={data.password_confirmation}
                        onChange={(event) => setData("password_confirmation", event.target.value)}
                        autoComplete="new-password"
                        aria-invalid={!!errors.password_confirmation}
                    />
                </Field>
                <PasswordStrength password={data.password} confirmation={data.password_confirmation} />
                <div className="flex items-center gap-3">
                    <Button disabled={processing || !isValid}>تحديث كلمة السر</Button>
                    <span role="status" className="text-body-sm text-success-fg">
                        {recentlySuccessful && "تم تحديث كلمة السر بنجاح."}
                    </span>
                </div>
            </form>
        </SectionCard>
    );
}
