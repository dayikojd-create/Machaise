import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Ma Chaise — Gestion de salon de coiffure",
  description:
    "Gère tes rendez-vous, ta clientèle, ton équipe et tes finances entre deux clients.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ma Chaise",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: "#F7F8F6",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr-CA" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F7F8F6] text-[#111827] font-sans selection:bg-[#94B432]/20">
        {children}
      </body>
    </html>
  );
}
