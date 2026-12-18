import { FormEventHandler, useRef, useState } from "react";
import { useForm } from "@inertiajs/react";
import Field from "@/Components/shared/Field";
import PasswordInput from "@/Components/shared/PasswordInput";
import SectionCard from "@/Components/shared/SectionCard";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";

export default function DeleteUserForm() {
    const [confirming, setConfirming] = useState(false);
    const passwordInput = useRef<HTMLInputElement>(null);
    const { data, setData, delete: destroy, processing, reset, errors } = useForm({ password: "" });

    const close = () => {
        setConfirming(false);
        reset();
    };

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        destroy(route("profile.destroy"), {
            preserveScroll: true,
            onSuccess: close,
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    return (
        <SectionCard
            title={<span className="text-danger-fg">حذف الحساب</span>}
            description="لا يمكن التراجع عن هذا الإجراء."
            className="max-w-2xl"
        >
            <p className="text-body-md text-fg-secondary">
                عند حذف حسابك تُحذف جميع موارده وبياناته نهائيًا. نزّل قبل ذلك أي بيانات تريد الاحتفاظ بها.
            </p>
            <Button variant="destructive" className="w-fit" onClick={() => setConfirming(true)}>
                حذف الحساب
            </Button>

            <Dialog open={confirming} onOpenChange={(open) => (open ? setConfirming(true) : close())}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>حذف حسابك نهائيًا؟</DialogTitle>
                        <DialogDescription>أدخل كلمة السر لتأكيد حذف الحساب وجميع بياناته.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="contents">
                        <Field label="كلمة السر" htmlFor="delete_password" error={errors.password}>
                            <PasswordInput
                                id="delete_password"
                                ref={passwordInput}
                                value={data.password}
                                onChange={(event) => setData("password", event.target.value)}
                                autoComplete="current-password"
                                autoFocus
                                aria-invalid={!!errors.password}
                            />
                        </Field>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={close}>
                                إلغاء
                            </Button>
                            <Button type="submit" variant="destructive" disabled={processing}>
                                حذف الحساب
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </SectionCard>
    );
}
