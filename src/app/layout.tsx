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

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://rallyplay.vercel.app"
).replace(/\/+$/, "");

const SITE_TITLE = "rally — Where would a pro hit it?";
const SITE_DESCRIPTION =
  "Play real pro tennis rallies, paused right before contact. Pick your shot on the court and see what the pro actually did.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "kDnzE_2so3kr2uexmHWo3Ap510PkRkuaWDUSvNS7A3w" },
  title: {
    default: SITE_TITLE,
    template: "%s · rally",
  },
  description: SITE_DESCRIPTION,
  applicationName: "rally",
  category: "sports",
  keywords: [
    "tennis quiz",
    "tennis tactics",
    "pro tennis",
    "tennis strategy",
    "court geometry",
    "shot selection",
    "ATP",
    "WTA",
    "rally",
  ],
  authors: [{ name: "Nishil Faldu", url: "https://github.com/nishilfaldu" }],
  creator: "Nishil Faldu",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "rally",
    locale: "en_US",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  appleWebApp: {
    capable: true,
    title: "rally",
    statusBarStyle: "default",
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
