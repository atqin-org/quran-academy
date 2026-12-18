import forms from "@tailwindcss/forms";
import defaultTheme from "tailwindcss/defaultTheme";

/** A design token from resources/css/app.css, usable with opacity modifiers. */
const token = (name) => `hsl(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: "class",
    content: [
        "./vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php",
        "./storage/framework/views/*.php",
        "./resources/views/**/*.blade.php",
        "./resources/js/**/*.{ts,tsx}",
    ],
    theme: {
        container: {
            center: true,
            padding: "2rem",
            screens: {
                "2xl": "1400px",
            },
        },
        extend: {
            colors: {
                background: token("background"),
                foreground: token("foreground"),
                canvas: token("canvas"),
                border: {
                    DEFAULT: token("border"),
                    subtle: token("border-subtle"),
                    strong: token("border-strong"),
                },
                input: token("input"),
                ring: token("ring"),
                primary: {
                    DEFAULT: token("primary"),
                    hover: token("primary-hover"),
                    foreground: token("primary-foreground"),
                },
                secondary: {
                    DEFAULT: token("secondary"),
                    hover: token("secondary-hover"),
                    foreground: token("secondary-foreground"),
                },
                destructive: {
                    DEFAULT: token("destructive"),
                    hover: token("destructive-hover"),
                    foreground: token("destructive-foreground"),
                },
                disabled: {
                    DEFAULT: token("disabled"),
                    foreground: token("disabled-foreground"),
                },
                muted: {
                    DEFAULT: token("muted"),
                    foreground: token("muted-foreground"),
                },
                accent: {
                    DEFAULT: token("accent"),
                    foreground: token("accent-foreground"),
                },
                popover: {
                    DEFAULT: token("popover"),
                    foreground: token("popover-foreground"),
                },
                card: {
                    DEFAULT: token("card"),
                    foreground: token("card-foreground"),
                },
                subtle: {
                    DEFAULT: token("subtle"),
                    strong: token("subtle-strong"),
                },
                inverse: {
                    DEFAULT: token("inverse"),
                    foreground: token("inverse-foreground"),
                },
                fg: {
                    secondary: token("fg-secondary"),
                    muted: token("fg-muted"),
                    subtle: token("fg-subtle"),
                },
                status: {
                    DEFAULT: token("status"),
                    border: token("status-border"),
                },
                overlay: "var(--overlay)",
                toast: {
                    DEFAULT: token("toast"),
                    border: token("toast-border"),
                    foreground: token("toast-foreground"),
                    muted: token("toast-muted"),
                },
                // DEFAULT is the dot or icon, `fg` is text, `soft` a tinted surface behind an icon.
                ...Object.fromEntries(
                    ["success", "danger", "warning", "info"].map((name) => [
                        name,
                        { DEFAULT: token(name), fg: token(`${name}-fg`), soft: token(`${name}-soft`) },
                    ])
                ),
                ...Object.fromEntries(
                    [
                        "present",
                        "absent",
                        "excused",
                        "late",
                        "kicked",
                    ].map((name) => [
                        name,
                        { DEFAULT: token(name), fg: token(`${name}-fg`) },
                    ])
                ),
                rating: {
                    great: token("rating-great"),
                    good: token("rating-good"),
                    mid: token("rating-mid"),
                    bad: token("rating-bad"),
                    "not-memorized": token("rating-not-memorized"),
                },
                progress: {
                    hifdh: token("progress-hifdh"),
                    tikrar: token("progress-tikrar"),
                    track: token("progress-track"),
                },
            },
            borderRadius: {
                xs: "4px",
                sm: "6px",
                md: "8px",
                lg: "var(--radius)",
                xl: "16px",
                "2xl": "20px",
                "3xl": "28px",
            },
            // Never reuse a colour name here: `shadow-card` would also tint the shadow.
            boxShadow: {
                low: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
                raised: "0 4px 12px -2px rgb(0 0 0 / 0.08)",
                float: "0 12px 32px -4px rgb(0 0 0 / 0.14)",
                sheet: "0 -8px 32px -4px rgb(0 0 0 / 0.14)",
            },
            fontFamily: {
                sans: ["IBM Plex Sans Arabic", ...defaultTheme.fontFamily.sans],
                display: [
                    "Noto Naskh Arabic",
                    "IBM Plex Sans Arabic",
                    ...defaultTheme.fontFamily.serif,
                ],
                quran: ["Amiri Quran", ...defaultTheme.fontFamily.serif],
                mono: ["IBM Plex Mono", ...defaultTheme.fontFamily.mono],
            },
            // Keep these names in sync with the font-size group in lib/utils.ts.
            fontSize: {
                h1: ["30px", "42px"],
                h2: ["24px", "34px"],
                h3: ["20px", "30px"],
                h4: ["18px", "28px"],
                h5: ["16px", "24px"],
                "num-xl": ["40px", "48px"],
                "num-lg": ["28px", "36px"],
                "num-md": ["20px", "28px"],
                "num-sm": ["14px", "20px"],
                "body-lg": ["16px", "28px"],
                "body-md": ["14px", "24px"],
                "body-sm": ["13px", "22px"],
                "body-xs": ["12px", "20px"],
            },
            backgroundImage: {
                "star-pattern": "var(--star-pattern)",
            },
            transitionDuration: {
                instant: "100ms",
                fast: "160ms",
                base: "220ms",
                slow: "320ms",
            },
            transitionTimingFunction: {
                standard: "cubic-bezier(0.2, 0, 0, 1)",
                enter: "cubic-bezier(0.22, 1, 0.36, 1)",
                exit: "cubic-bezier(0.4, 0, 1, 1)",
            },
            keyframes: {
                "accordion-down": {
                    from: { height: 0 },
                    to: { height: "var(--radix-accordion-content-height)" },
                },
                "accordion-up": {
                    from: { height: "var(--radix-accordion-content-height)" },
                    to: { height: 0 },
                },
            },
            animation: {
                "accordion-down": "accordion-down 0.2s ease-out",
                "accordion-up": "accordion-up 0.2s ease-out",
            },
        },
    },

    plugins: [
        forms,
        require("tailwindcss-animate"),
        require("tailwind-scrollbar"),
    ],
};
