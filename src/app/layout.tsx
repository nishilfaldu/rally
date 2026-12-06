import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://rallyplay.vercel.app"
  ),
  title: "rally — Where would a pro hit it?",
  description:
    "Six real rallies, paused the moment the ball is struck. Pick your shot.",
  openGraph: {
    title: "rally — Where would a pro hit it?",
    description:
      "Six real rallies, paused the moment the ball is struck. Pick your shot.",
    images: ["/api/og?score=88&grid=GGYGRG&g=92&w=85&s=87"],
  },
  twitter: {
    card: "summary_large_image",
    title: "rally — Where would a pro hit it?",
    description:
      "Six real rallies, paused the moment the ball is struck. Pick your shot.",
    images: ["/api/og?score=88&grid=GGYGRG&g=92&w=85&s=87"],
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F2EB",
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
      className={`${plusJakartaSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[#F5F2EB] font-sans text-[#14221B] antialiased selection:bg-[#163D2B] selection:text-[#F5F2EB]">
        {children}
      </body>
    </html>
  );
}
