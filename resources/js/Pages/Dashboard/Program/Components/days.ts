export const DAYS_OF_WEEK = [
    { value: "Sat", label: "السبت", dayIndex: 6 },
    { value: "Sun", label: "الأحد", dayIndex: 0 },
    { value: "Mon", label: "الإثنين", dayIndex: 1 },
    { value: "Tue", label: "الثلاثاء", dayIndex: 2 },
    { value: "Wed", label: "الأربعاء", dayIndex: 3 },
    { value: "Thu", label: "الخميس", dayIndex: 4 },
    { value: "Fri", label: "الجمعة", dayIndex: 5 },
];

/** Older programs store "Saturday" where newer ones store "Sat". */
export function dayKey(value: string): string {
    return value.slice(0, 3);
}

/** "Sat" → "السبت" */
export function dayLabel(value: string): string {
    return DAYS_OF_WEEK.find((day) => day.value === dayKey(value))?.label ?? value;
}

export function dayOf(date: Date): (typeof DAYS_OF_WEEK)[number] {
    return DAYS_OF_WEEK.find((day) => day.dayIndex === date.getDay()) ?? DAYS_OF_WEEK[0];
}
