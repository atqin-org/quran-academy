import { Head } from "@inertiajs/react";
import { Bell, LockKeyhole, SunMoon, Trash2, User } from "lucide-react";
import PageHeader from "@/Components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/Components/ui/tabs";
import DashboardLayout from "@/Layouts/DashboardLayout";
import { roleLabel } from "@/lib/domain";
import { NotificationPreferenceRow, PageProps } from "@/types";
import AppearanceForm from "./Partials/AppearanceForm";
import DeleteUserForm from "./Partials/DeleteUserForm";
import UpdateNotificationPreferencesForm from "./Partials/UpdateNotificationPreferencesForm";
import UpdatePasswordForm from "./Partials/UpdatePasswordForm";
import UpdateProfileInformationForm from "./Partials/UpdateProfileInformationForm";

type EditProps = PageProps<{
    mustVerifyEmail: boolean;
    status?: string;
    preferences: NotificationPreferenceRow[];
}>;

const SECTIONS = [
    { value: "profile", label: "الحساب", icon: User },
    { value: "password", label: "كلمة السر", icon: LockKeyhole },
    { value: "notifications", label: "التنبيهات", icon: Bell },
    { value: "appearance", label: "المظهر", icon: SunMoon },
    { value: "delete", label: "حذف الحساب", icon: Trash2 },
];

export default function Edit({ auth, mustVerifyEmail, status, preferences }: EditProps) {
    return (
        <DashboardLayout user={auth.user}>
            <Head title="الملف الشخصي" />
            <PageHeader
                title="الملف الشخصي"
                description={`${auth.user.name} ${auth.user.last_name} · ${roleLabel(auth.user.role)}`}
            />

            <Tabs
                defaultValue="profile"
                orientation="vertical"
                className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]"
            >
                <TabsList
                    aria-label="أقسام الملف الشخصي"
                    className="scrollbar-wraper flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-xl border bg-card p-2 lg:flex-col lg:items-stretch"
                >
                    {SECTIONS.map(({ value, label, icon: Icon }) => (
                        <TabsTrigger
                            key={value}
                            value={value}
                            className="h-11 shrink-0 justify-start gap-3 rounded-lg px-3 data-[state=active]:bg-subtle data-[state=active]:shadow-none dark:data-[state=active]:bg-subtle"
                        >
                            <Icon
                                className={`h-[18px] w-[18px] ${value === "delete" ? "text-danger-fg" : ""}`}
                                strokeWidth={1.75}
                            />
                            {label}
                        </TabsTrigger>
                    ))}
                </TabsList>
                <TabsContent value="profile" className="mt-0">
                    <UpdateProfileInformationForm mustVerifyEmail={mustVerifyEmail} status={status} />
                </TabsContent>
                <TabsContent value="password" className="mt-0">
                    <UpdatePasswordForm />
                </TabsContent>
                <TabsContent value="notifications" className="mt-0">
                    <UpdateNotificationPreferencesForm preferences={preferences} />
                </TabsContent>
                <TabsContent value="appearance" className="mt-0">
                    <AppearanceForm />
                </TabsContent>
                <TabsContent value="delete" className="mt-0">
                    <DeleteUserForm />
                </TabsContent>
            </Tabs>
        </DashboardLayout>
    );
}
