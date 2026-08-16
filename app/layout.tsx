import type { Metadata } from "next";
import "./globals.css";


import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
    title: "The Base Engine | HR Workforce Intelligence",
    description: "AI Assistant for HR teams to query, analyze, and visualize employee insights.",
};
export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
 
        <body className="antialiased font-sans min-h-screen bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      
                {children}

        </ThemeProvider>
        </body>
        </html>
    );
}


