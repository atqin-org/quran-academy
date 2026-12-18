import { FormEvent, useEffect, useState } from "react";
import { router } from "@inertiajs/react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import DatePicker from "@/Components/shared/DatePicker";
import Field from "@/Components/shared/Field";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { Input } from "@/Components/ui/input";

interface SessionValues {
    date: Date | undefined;
    startTime: string;
    endTime: string;
}

interface SessionDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    submitLabel: string;
    /** Receives the POST with `session_date`, `start_time` and `end_time`. */
    url: string;
    initial?: SessionValues;
    successMessage: string;
    errorMessage: string;
}

const EMPTY: SessionValues = { date: undefined, startTime: "", endTime: "" };

/** Date and times of one session, for a new extra session or an existing one. */
export default function SessionDialog({
    open,
    onOpenChange,
    title,
    description,
    submitLabel,
    url,
    initial = EMPTY,
    successMessage,
    errorMessage,
}: SessionDialogProps) {
    const [values, setValues] = useState(initial);
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        if (open) {
            setValues(initial);
        }
    }, [open]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!values.date) {
            toast.error("يرجى اختيار تاريخ الحصة");
            return;
        }
        router.post(
            url,
            {
                session_date: format(values.date, "yyyy-MM-dd"),
                start_time: values.startTime || null,
                end_time: values.endTime || null,
            },
            {
                preserveState: false,
                onStart: () => setProcessing(true),
                onSuccess: () => {
                    toast.success(successMessage);
                    onOpenChange(false);
                },
                onError: () => {
                    toast.error(errorMessage);
                },
                onFinish: () => setProcessing(false),
            }
        );
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="contents">
                    <Field label="تاريخ الحصة" htmlFor="session_date">
                        <DatePicker
                            id="session_date"
                            value={values.date}
                            onValueChange={(date) => setValues({ ...values, date })}
                        />
                    </Field>
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="وقت البداية" htmlFor="start_time">
                            <Input
                                id="start_time"
                                type="time"
                                value={values.startTime}
                                onChange={(event) => setValues({ ...values, startTime: event.target.value })}
                            />
                        </Field>
                        <Field label="وقت النهاية" htmlFor="end_time">
                            <Input
                                id="end_time"
                                type="time"
                                value={values.endTime}
                                onChange={(event) => setValues({ ...values, endTime: event.target.value })}
                            />
                        </Field>
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            إلغاء
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                            {submitLabel}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
