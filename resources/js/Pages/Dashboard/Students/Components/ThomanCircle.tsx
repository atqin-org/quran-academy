interface ThomanCircleProps {
    /** Athman done in the hizb, 0 to 8. */
    value: number;
    size?: number;
}

/** Ring of eight segments, one per thumn, filled clockwise from the top. */
export default function ThomanCircle({ value, size = 20 }: ThomanCircleProps) {
    const filled = Math.max(0, Math.min(8, value));
    const radius = 8;
    const segment = (2 * Math.PI * radius) / 8;

    return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden>
            {Array.from({ length: 8 }, (_, index) => (
                <circle
                    key={index}
                    cx="10"
                    cy="10"
                    r={radius}
                    strokeWidth="2.5"
                    strokeDasharray={`${segment - 1.8} ${segment * 7 + 1.8}`}
                    transform={`rotate(${index * 45 - 90} 10 10)`}
                    className={index < filled ? "stroke-progress-hifdh" : "stroke-progress-track"}
                />
            ))}
        </svg>
    );
}
