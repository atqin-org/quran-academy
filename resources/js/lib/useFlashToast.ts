import { useEffect } from "react";
import { usePage } from "@inertiajs/react";
import { toast } from "sonner";
import type { PageProps } from "@/types";

interface Flash {
    success?: string | null;
    error?: string | null;
}

/** Shows the message a controller left with `->with('success' | 'error', ...)`. */
export function useFlashToast(): void {
    const { flash } = usePage<PageProps<{ flash?: Flash }>>().props;

    useEffect(() => {
        if (flash?.success) {
            toast.success(flash.success);
        }
        if (flash?.error) {
            toast.error(flash.error);
        }
    }, [flash]);
}
