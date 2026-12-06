import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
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
  title: "rally — Where would a pro hit it?",
  description:
    "Six real rallies, paused the moment the ball is struck. Pick your shot.",
  openGraph: {
    title: "rally — Where would a pro hit it?",
    description:
      "Six real rallies, paused the moment the ball is struck. Pick your shot.",
    images: ["/api/og?score=88&tier=5.0+College+Grinder&grid=GGYGRG&g=92&w=85&s=87"],
  },
  twitter: {
    card: "summary_large_image",
    title: "rally — Where would a pro hit it?",
    description:
      "Six real rallies, paused the moment the ball is struck. Pick your shot.",
    images: ["/api/og?score=88&tier=5.0+College+Grinder&grid=GGYGRG&g=92&w=85&s=87"],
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
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F5F2EB] font-sans text-[#14221B] antialiased selection:bg-[#163D2B] selection:text-[#F5F2EB]">
        {children}
      </body>
    </html>
  );
}
