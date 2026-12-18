import { ReactNode } from "react";
import { Link } from "@inertiajs/react";

interface RankListProps {
    students: { id: number; name: string; value: ReactNode }[];
}

/** Numbered students, each linked to the profile, with a figure at the end of the row. */
export default function RankList({ students }: RankListProps) {
    return (
        <ol className="divide-y">
            {students.map((student, index) => (
                <li key={student.id} className="flex min-h-11 items-center gap-3 py-1.5 text-body-md">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-subtle font-display text-body-sm font-bold">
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
