import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Base Engine",
  description: "AI Consultant about the company employees",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased font-mono min-h-screen bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
