import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "The Base Engine | AI HR Database Consultant",
    description: "Natural language interface to query, analyze, and visualize workforce data.",
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className="dark">
        <body className="antialiased font-sans min-h-screen bg-background text-foreground">
        {children}
        </body>
        </html>
    );
}