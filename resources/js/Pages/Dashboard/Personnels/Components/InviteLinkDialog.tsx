import { useRef } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import Banner from "@/Components/shared/Banner";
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

export interface Invite {
    url: string;
    userLabel?: string;
    warning?: string;
}

export default function InviteLinkDialog({ invite, onClose }: { invite: Invite | null; onClose: () => void }) {
    const input = useRef<HTMLInputElement>(null);

    const selectLink = () => {
        input.current?.focus();
        input.current?.select();
    };

    const copy = async () => {
        if (!invite) {
            return;
        }
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(invite.url);
            } else {
                selectLink();
                document.execCommand("copy");
            }
            toast.success("تم نسخ الرابط");
        } catch {
            toast.error("تعذّر النسخ التلقائي: حدّد الرابط وانسخه يدويًا");
            selectLink();
        }
    };

    return (
        <Dialog open={invite !== null} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    selectLink();
                }}
            >
                <DialogHeader>
                    <DialogTitle>رابط تفعيل الحساب</DialogTitle>
                    <DialogDescription>
                        شارك هذا الرابط مع {invite?.userLabel ?? "الموظف"} لإكمال تفعيل الحساب. صلاحيته 7 أيام.
                    </DialogDescription>
                </DialogHeader>
                {invite?.warning && <Banner tone="warning" title={invite.warning} />}
                <div className="flex items-center gap-2">
                    <Input
                        ref={input}
                        readOnly
                        dir="ltr"
                        aria-label="رابط الدعوة"
                        className="font-mono text-body-xs"
                        value={invite?.url ?? ""}
                        onFocus={(event) => event.currentTarget.select()}
                    />
                    <Button type="button" onClick={copy}>
                        <Copy className="h-4 w-4" />
                        نسخ
                    </Button>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        إغلاق
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
