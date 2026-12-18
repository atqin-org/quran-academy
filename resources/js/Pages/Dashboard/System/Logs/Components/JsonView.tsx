/** One JSON token and the colour of its kind. */
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?/g;

function colourOf(token: string, isKey: boolean): string {
    if (isKey) {
        return "text-info-fg";
    }
    if (token.startsWith('"')) {
        return "text-success-fg";
    }
    return /^-?\d/.test(token) ? "text-warning-fg" : "text-fg-muted";
}

/** Indented JSON with coloured keys and values. React escapes the text, so logged input cannot inject HTML. */
export default function JsonView({ data }: { data: unknown }) {
    const json = JSON.stringify(data, null, 2);
    const parts: React.ReactNode[] = [];
    let last = 0;

    for (const match of json.matchAll(TOKEN)) {
        const token = match[1] ?? match[0];
        const start = match.index ?? 0;
        parts.push(json.slice(last, start));
        parts.push(
            <span key={start} className={colourOf(token, match[2] !== undefined)}>
                {token}
            </span>
        );
        last = start + token.length;
    }
    parts.push(json.slice(last));

    return (
        <pre
            dir="ltr"
            className="scrollbar-wraper mt-2 max-h-60 overflow-auto rounded-lg bg-subtle p-3 font-mono text-body-xs"
        >
            {parts}
        </pre>
    );
}
