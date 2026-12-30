import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "MedCore HMS — Hospital Management System",
  description:
    "Clinical operations, patient records, diagnosis tracking, and pharmacy inventory management.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-[#f4f7fa] text-slate-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
