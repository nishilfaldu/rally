import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: "CourtIQ — Pro Tennis Tactical Quiz",
  description:
    "6 real pro rallies. Freeze at contact. Click directly on the broadcast court to find the winning tour-level shot — the obvious shot is a trap.",
  openGraph: {
    title: "CourtIQ — Pro Tennis Tactical Quiz",
    description:
      "6 real pro rallies. Freeze at contact. The obvious shot is a trap.",
    images: ["/api/og?score=88&tier=5.0+College+Grinder&grid=GGYGRG&g=92&w=85&s=87"],
  },
  twitter: {
    card: "summary_large_image",
    title: "CourtIQ — Pro Tennis Tactical Quiz",
    description:
      "6 real pro rallies. Freeze at contact. The obvious shot is a trap.",
    images: ["/api/og?score=88&tier=5.0+College+Grinder&grid=GGYGRG&g=92&w=85&s=87"],
  },
};

export const viewport: Viewport = {
  themeColor: "#070B10",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#070B10] font-sans text-slate-100 antialiased selection:bg-[#D4FF2A] selection:text-[#070B10]">
        {children}
      </body>
    </html>
  );
}
