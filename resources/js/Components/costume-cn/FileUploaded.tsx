import { useEffect, useMemo, useState } from "react";
import { Download, Eye, FileText, Image, Trash2 } from "lucide-react";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { cn } from "@/lib/utils";

export interface FileUploadedProps {
    /** A file picked just now, or the stored path of an earlier one. */
    file: File | string;
    setData: (key: string, value: any) => void;
    name: string;
    className?: string;
}

/** Stored files are named `<size in bytes>___<original name>___<random>.<extension>`. */
function describe(file: File | string) {
    if (typeof file !== "string") {
        return { label: file.name, bytes: file.size, extension: file.name.split(".").pop() ?? "" };
    }

    const base = file.split("/").pop() ?? "";
    const [size, original] = base.split("___");
    const extension = base.split(".").pop() ?? "";
    return { label: original ? `${original}.${extension}` : base, bytes: Number(size) || 0, extension };
}

export default function FileUploaded({ file, setData, name, className }: FileUploadedProps) {
    const [open, setOpen] = useState(false);
    const { label, bytes, extension } = describe(file);
    const url = useMemo(() => (typeof file === "string" ? `/storage/${file}` : URL.createObjectURL(file)), [file]);

    useEffect(() => () => (typeof file === "string" ? undefined : URL.revokeObjectURL(url)), [file, url]);

    const isImage = /^(jpe?g|png)$/i.test(extension);
    const isPdf = /^pdf$/i.test(extension);
    const Icon = isImage ? Image : FileText;
    const size = bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(2)} م.ب` : "";

    return (
        <div className={cn("flex w-full items-center gap-3 rounded-xl border bg-subtle p-3", className)}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-fg-secondary">
                <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
                <div dir="ltr" className="truncate text-end text-sm font-medium">
                    {label}
                </div>
                <div className="text-body-xs text-fg-muted">{size}</div>
            </div>
            <div className="flex shrink-0">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    aria-label="عرض الملف"
                    onClick={() => setOpen(true)}
                >
                    <Eye className="h-4 w-4" />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 text-danger-fg"
                    aria-label="إزالة الملف"
                    onClick={() => setData(name, undefined)}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>عرض الملف</DialogTitle>
                        <DialogDescription>
                            <bdi>{label}</bdi> {size && `· ${size}`}
                        </DialogDescription>
                    </DialogHeader>
                    {isImage && <img src={url} alt={label} className="mx-auto max-h-[60vh] rounded-lg object-contain" />}
                    {isPdf && <embed src={url} type="application/pdf" className="h-[60vh] w-full rounded-lg" />}
                    {!isImage && !isPdf && (
                        <p className="py-8 text-center text-body-md text-fg-muted">لا يمكن عرض هذا النوع من الملفات.</p>
                    )}
                    <DialogFooter>
                        <Button asChild>
                            <a href={url} download={label}>
                                <Download className="h-4 w-4" />
                                تحميل
                            </a>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
