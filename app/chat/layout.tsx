import { SidebarProvider } from "@/components/ui/sidebar";

export default function ChatDashboardLayout({
                                                children,
                                            }: {
    children: React.ReactNode;
}) {
    return (
        <SidebarProvider>
            <div className="w-full h-screen overflow-hidden flex bg-background text-foreground">
                {children}
            </div>
        </SidebarProvider>
    );
}