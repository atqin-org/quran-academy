import { RATING } from "@/lib/domain";
import { cn } from "@/lib/utils";
import type { Rating } from "./types";

interface Props {
    /** Every hizb tested so far, with its latest rating. */
    testedHizbs: { hizb_number: number; rating: Rating | null }[];
}

/** 60 cells, one per hizb, from the right. A tested hizb takes the colour of its latest rating. */
export default function RepetitionsBar({ testedHizbs }: Props) {
    const ratings = new Map(testedHizbs.map((hizb) => [hizb.hizb_number, hizb.rating]));

    return (
        <div>
            <div className="flex h-3 gap-px overflow-hidden rounded-full">
                {Array.from({ length: 60 }, (_, index) => index + 1).map((number) => {
                    const tested = ratings.has(number);
                    const rating = ratings.get(number);
                    const label = rating ? RATING[rating].label : "دون تقييم";

                    return (
                        <span
                            key={number}
                            title={`الحزب ${number}${tested ? ` · ${label}` : ""}`}
                            className={cn(
                                "flex-1",
                                !tested && "bg-progress-track",
                                tested && (rating ? `${RATING[rating].text} bg-current` : "bg-progress-tikrar")
                            )}
                        />
                    );
                })}
            </div>
            <div className="mt-1 flex justify-between text-body-xs text-fg-muted">
                <span>الحزب 1</span>
                <span>الحزب 60</span>
            </div>
        </div>
    );
}
