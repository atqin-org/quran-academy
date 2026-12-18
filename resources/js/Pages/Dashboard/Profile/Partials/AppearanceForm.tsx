import SectionCard from "@/Components/shared/SectionCard";
import ThemeSwitch from "@/Components/shared/ThemeSwitch";

export default function AppearanceForm() {
    return (
        <SectionCard
            title="المظهر"
            description="اختر الوضع الفاتح أو الداكن، أو «تلقائي» ليتبع إعداد جهازك. يُحفظ الاختيار في هذا المتصفح."
            className="max-w-2xl"
        >
            <ThemeSwitch className="h-11 max-w-sm" />
        </SectionCard>
    );
}
