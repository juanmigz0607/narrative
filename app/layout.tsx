import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: "AutoNarrate — OJT Daily Narrative Reports",
    template: "%s | AutoNarrate",
  },
  description:
    "Academic OJT daily narrative report workspace for organizing daily training logs and reports.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh w-full max-w-full bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
