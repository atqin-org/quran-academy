import ProgramForm, { type EditableProgram, type ProgramFormOptions } from "./Components/ProgramForm";
import { PageProps } from "@/types";

export default function Edit({
    auth,
    program,
    subjects,
    clubs,
    categories,
    accessMap,
}: PageProps<ProgramFormOptions & { program: EditableProgram }>) {
    return (
        <ProgramForm
            user={auth.user}
            program={program}
            subjects={subjects}
            clubs={clubs}
            categories={categories}
            accessMap={accessMap}
        />
    );
}
