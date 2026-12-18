import ClubForm, { type Club } from "./Components/ClubForm";
import { PageProps } from "@/types";

export default function Edit({ auth, club }: PageProps<{ club: Club }>) {
    return <ClubForm user={auth.user} club={club} />;
}
