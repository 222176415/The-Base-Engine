import { Info } from "lucide-react";
import { Alert, AlertDescription } from "../ui/alert";
import Link from "next/link";

export const ProjectInfo = () => {
    return (
        <div className="bg-muted p-4 mt-auto rounded-b-xl">
            <Alert className="bg-muted text-muted-foreground border-0">
                <Info className="h-4 w-4 text-primary" />
                <AlertDescription>
                    <strong>The Base Engine</strong> uses the{" "}
                    <Link target="_blank" className="text-primary underline" href="https://sdk.vercel.ai">AI SDK</Link>{" "}
                    to query secure company PostgreSQL employee records using natural language.
                </AlertDescription>
            </Alert>
        </div>
    );
};