import ProgramForm, { type ProgramFormOptions } from "./Components/ProgramForm";
import { PageProps } from "@/types";

export default function Create({ auth, subjects, clubs, categories, accessMap }: PageProps<ProgramFormOptions>) {
    return (
        <ProgramForm
            user={auth.user}
            subjects={subjects}
            clubs={clubs}
            categories={categories}
            accessMap={accessMap}
        />
    );
}
