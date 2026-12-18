import ClubForm from "./Components/ClubForm";
import { PageProps } from "@/types";

export default function Create({ auth }: PageProps) {
    return <ClubForm user={auth.user} />;
}
