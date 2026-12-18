import { ReactNode, useId } from "react";
import { Check } from "lucide-react";
import Chip from "@/Components/shared/Chip";
import { Button } from "@/Components/ui/button";
import { Switch } from "@/Components/ui/switch";
import { cn } from "@/lib/utils";
import { AvatarStyle, BoringVariant, HashvatarMode, HashvatarTones, TUser } from "@/types";
import Avatar from "./Avatar";

interface AvatarPickerProps {
    user: Pick<TUser, "name" | "last_name">;
    style: AvatarStyle;
    color: string | null;
    variant: BoringVariant | null;
    hashvatarMode: HashvatarMode | null;
    hashvatarAnimated: boolean;
    hashvatarTones: HashvatarTones | null;
    onChange: (
        next: Partial<{
            avatar_style: AvatarStyle;
            avatar_color: string | null;
            avatar_variant: BoringVariant | null;
            hashvatar_mode: HashvatarMode | null;
            hashvatar_animated: boolean;
            hashvatar_tones: HashvatarTones | null;
        }>
    ) => void;
}

const STYLES: { value: AvatarStyle; label: string }[] = [
    { value: "initials", label: "الأحرف الأولى" },
    { value: "hashvatar", label: "هاش" },
    { value: "boring", label: "ملوّن" },
];

/** Colours a user can save for their avatar. They are stored as values, so they are not theme tokens. */
const SWATCHES = [
    "#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16", "#22c55e", "#10b981", "#14b8a6", "#06b6d4", "#3b82f6",
    "#6366f1", "#8b5cf6", "#a855f7", "#d946ef", "#ec4899", "#fde68a", "#bbf7d0", "#bae6fd", "#e5e7eb", "#000000",
];

const VARIANTS: { value: BoringVariant; label: string }[] = [
    { value: "beam", label: "Beam" },
    { value: "marble", label: "Marble" },
    { value: "pixel", label: "Pixel" },
    { value: "sunset", label: "Sunset" },
    { value: "ring", label: "Ring" },
    { value: "bauhaus", label: "Bauhaus" },
];

const MODES: { value: HashvatarMode; label: string }[] = [
    { value: "gradient", label: "تدرّج" },
    { value: "dither", label: "نقاط" },
];

const TONES: { value: HashvatarTones; label: string }[] = [
    { value: "auto", label: "تلقائي" },
    { value: "ocean", label: "محيط" },
    { value: "sunset", label: "غروب" },
    { value: "forest", label: "غابة" },
    { value: "candy", label: "حلوى" },
    { value: "warm", label: "دافئ" },
    { value: "mono", label: "أحادي" },
];

export default function AvatarPicker({
    user,
    style,
    color,
    variant,
    hashvatarMode,
    hashvatarAnimated,
    hashvatarTones,
    onChange,
}: AvatarPickerProps) {
    const animatedId = useId();

    const setStyle = (next: AvatarStyle) =>
        onChange({
            avatar_style: next,
            avatar_color: next === "initials" ? color : null,
            avatar_variant: next === "boring" ? (variant ?? "beam") : null,
            hashvatar_mode: next === "hashvatar" ? (hashvatarMode ?? "gradient") : null,
            hashvatar_animated: next === "hashvatar" ? hashvatarAnimated : false,
            hashvatar_tones: next === "hashvatar" ? (hashvatarTones ?? "auto") : null,
        });

    return (
        <div className="flex flex-col gap-5 sm:flex-row sm:gap-8">
            <Avatar
                user={{
                    ...user,
                    avatar_style: style,
                    avatar_color: color,
                    avatar_variant: variant,
                    hashvatar_mode: hashvatarMode,
                    hashvatar_animated: hashvatarAnimated,
                    hashvatar_tones: hashvatarTones,
                }}
                size="xl"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-5">
                <Choice label="النمط">
                    {STYLES.map((option) => (
                        <Chip
                            key={option.value}
                            active={style === option.value}
                            onClick={() => setStyle(option.value)}
                        >
                            {option.label}
                        </Chip>
                    ))}
                </Choice>

                {style === "initials" && (
                    <Choice label="اللون">
                        <Chip active={color === null} onClick={() => onChange({ avatar_color: null })}>
                            تلقائي
                        </Chip>
                        {SWATCHES.map((swatch) => (
                            <button
                                key={swatch}
                                type="button"
                                aria-label={`اللون ${swatch}`}
                                aria-pressed={color === swatch}
                                onClick={() => onChange({ avatar_color: swatch })}
                                style={{ backgroundColor: swatch }}
                                className={cn(
                                    "size-9 rounded-full border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                                    color === swatch && "ring-2 ring-ring ring-offset-2 ring-offset-card"
                                )}
                            />
                        ))}
                    </Choice>
                )}

                {style === "boring" && (
                    <Choice label="الشكل">
                        {VARIANTS.map((option) => {
                            const active = (variant ?? "beam") === option.value;
                            return (
                                <Button
                                    key={option.value}
                                    type="button"
                                    variant="outline"
                                    aria-pressed={active}
                                    onClick={() => onChange({ avatar_variant: option.value })}
                                    className={cn(
                                        "relative h-auto flex-col gap-1 px-3 py-2 text-body-xs",
                                        active && "border-primary bg-subtle"
                                    )}
                                >
                                    <Avatar
                                        user={{
                                            ...user,
                                            avatar_style: "boring",
                                            avatar_variant: option.value,
                                            avatar_color: null,
                                        }}
                                        size="md"
                                    />
                                    {option.label}
                                    {active && <Check className="absolute end-1 top-1 h-3 w-3" aria-hidden />}
                                </Button>
                            );
                        })}
                    </Choice>
                )}

                {style === "hashvatar" && (
                    <>
                        <Choice label="الوضع">
                            {MODES.map((option) => (
                                <Chip
                                    key={option.value}
                                    active={(hashvatarMode ?? "gradient") === option.value}
                                    onClick={() => onChange({ hashvatar_mode: option.value })}
                                >
                                    {option.label}
                                </Chip>
                            ))}
                        </Choice>
                        <Choice label="الألوان">
                            {TONES.map((option) => (
                                <Chip
                                    key={option.value}
                                    active={(hashvatarTones ?? "auto") === option.value}
                                    onClick={() => onChange({ hashvatar_tones: option.value })}
                                >
                                    {option.label}
                                </Chip>
                            ))}
                        </Choice>
                        <label
                            htmlFor={animatedId}
                            className="flex w-fit cursor-pointer items-center gap-3 text-sm font-medium"
                        >
                            <Switch
                                id={animatedId}
                                checked={hashvatarAnimated}
                                onCheckedChange={(checked) => onChange({ hashvatar_animated: checked })}
                            />
                            متحرّك
                        </label>
                    </>
                )}
            </div>
        </div>
    );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
    const id = useId();
    return (
        <div className="flex flex-col gap-2">
            <span id={id} className="text-body-sm font-medium">
                {label}
            </span>
            <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-2">
                {children}
            </div>
        </div>
    );
}
