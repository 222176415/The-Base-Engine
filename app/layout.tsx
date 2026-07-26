import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Base Engine",
  description: "Next.js app built with Tailwind CSS & shadcn UI",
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
