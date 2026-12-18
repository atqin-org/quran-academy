import { ReactNode } from "react";
import { Link } from "@inertiajs/react";
import { ACCENT, type Accent } from "@/lib/domain";
import { cn } from "@/lib/utils";

interface RankListProps {
    students: { id: number; name: string; value: ReactNode }[];
    /** Colour of the first three places. */
    accent?: Accent;
}

/** Numbered students, each linked to the profile, with a figure at the end of the row. */
export default function RankList({ students, accent = "success" }: RankListProps) {
    return (
        <ol className="divide-y">
            {students.map((student, index) => (
                <li key={student.id} className="flex min-h-11 items-center gap-3 py-1.5 text-body-md">
                    <span
                        className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full font-display text-body-sm font-bold",
                            index < 3 ? ACCENT[accent].chip : "bg-subtle"
                        )}
                    >
                        {index + 1}
                    </span>
                    <Link
                        href={`/students/${student.id}`}
                        className="min-w-0 flex-1 truncate font-medium underline-offset-4 hover:underline"
                    >
                        {student.name}
                    </Link>
                    <span className="shrink-0">{student.value}</span>
                </li>
            ))}
        </ol>
    );
}
