import { Chat } from "@/components/Basic Components/chat";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 space-y-6 text-center">
      {/* <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">The Base Engine</h1>
        <p className="text-muted-foreground text-lg">
          Next.js app initialized with Tailwind CSS & shadcn UI preset <code className="font-mono bg-muted px-2 py-1 rounded">b4c0Qcpcfp</code>
        </p>
      </div>
      <div className="flex gap-4">
        <Button>Get Started</Button>
        <Button variant="outline">Documentation</Button>
      </div> */}
    <div className="border bg-card rounded-lg shadow-sm w-full max-w-2xl mx-auto">
<Chat />
    </div>
    </main>
  );
}
