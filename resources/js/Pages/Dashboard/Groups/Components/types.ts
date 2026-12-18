export interface Student {
    id: number;
    first_name: string;
    last_name: string;
    group_id: number | null;
}

export interface Group {
    id: number;
    name: string;
    capacity?: number | null;
    students_count: number;
    students: Student[];
}

export const studentName = (student: Student) => `${student.first_name} ${student.last_name}`;

export const groupOption = (group: Group) => `فوج ${group.name} (${group.students_count} طالب)`;

/** True when every student of the group is in the selection. */
export const isEmptiedBy = (group: Group, selected: number[]) =>
    group.students_count > 0 &&
    group.students.filter((student) => selected.includes(student.id)).length === group.students_count;
