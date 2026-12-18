import { useState } from "react";
import { Upload } from "lucide-react";
import { useDropzone, type DropzoneOptions } from "react-dropzone";
import { cn } from "@/lib/utils";

interface DropzoneProps {
    onDrop: NonNullable<DropzoneOptions["onDrop"]>;
    label?: string;
    className?: string;
}

/** Area to click or drop one file on: an image or a PDF of up to 6 MB, as the server accepts. */
export default function Dropzone({ onDrop, label = "اضغط أو اسحب الملف هنا", className }: DropzoneProps) {
    const [error, setError] = useState<string | null>(null);
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        maxFiles: 1,
        maxSize: 6 * 1024 * 1024,
        accept: { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"], "application/pdf": [".pdf"] },
        onDrop: (accepted, rejected, event) => {
            setError(rejected.length > 0 ? "اختر ملفًا واحدًا من نوع jpg أو png أو pdf، وحجمه أقل من 6 م.ب." : null);
            onDrop(accepted, rejected, event);
        },
    });

    return (
        <div className="flex flex-col gap-1">
            <div
                {...getRootProps()}
                className={cn(
                    "flex min-h-36 w-full cursor-pointer select-none flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-strong bg-subtle p-4 text-center transition-colors hover:bg-subtle-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isDragActive && "border-ring bg-subtle-strong",
                    className
                )}
            >
                <input {...getInputProps()} />
                <Upload className="mb-1 h-5 w-5" strokeWidth={1.75} aria-hidden />
                <span className="text-sm font-semibold">{isDragActive ? "أفلت الملف هنا" : label}</span>
                <span dir="ltr" className="text-body-xs text-fg-muted">
                    jpg, png, pdf
                </span>
            </div>
            {error && (
                <p role="alert" className="text-body-xs text-danger-fg">
                    {error}
                </p>
            )}
        </div>
    );
}
