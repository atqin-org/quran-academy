import { PropsWithChildren, useState } from "react";
import { Menu } from "lucide-react";
import Sidebar from "@/Components/costume-cn/Sidebar";
import { Button } from "@/Components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/Components/ui/sheet";
import { Toaster } from "@/Components/ui/sonner";
import { TUser } from "@/types";

const SIDEBAR_COLLAPSED_KEY = "sidebar-collapsed";

export default function DashboardLayout({ user, children }: PropsWithChildren<{ user: TUser }>) {
    const [isCollapsed, setIsCollapsed] = useState(
        () => typeof window !== "undefined" && localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true"
    );

    const toggleSidebar = () => {
        setIsCollapsed((previous) => {
            localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(!previous));
            return !previous;
        });
    };

    return (
        <div className="flex h-[100svh] w-full gap-3 overflow-hidden bg-background bg-star-pattern p-3 lg:gap-4 lg:p-4">
            <Toaster />

            <div className="hidden md:block">
                <Sidebar auth={user} isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />
            </div>

            <div className="scrollbar-wraper relative flex min-w-0 flex-1 flex-col overflow-y-auto rounded-2xl border bg-card px-4 py-5 md:px-6 lg:px-8 lg:py-7">
                <Sheet>
                    <SheetTrigger className="mb-4 md:hidden" asChild>
                        <Button variant="outline" className="w-fit shrink-0">
                            <Menu className="h-4 w-4" /> القائمة
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="right" className="w-72 p-3">
                        <SheetTitle className="sr-only">القائمة</SheetTitle>
                        <SheetDescription className="sr-only">صفحات التطبيق وحسابك</SheetDescription>
                        <Sidebar auth={user} mobile />
                    </SheetContent>
                </Sheet>
                <main className="flex flex-1 flex-col gap-6">{children}</main>
            </div>
        </div>
    );
}
