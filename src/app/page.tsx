import { RallyApp } from "@/components/RallyApp";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://rallyplay.vercel.app"
).replace(/\/+$/, "");

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "rally",
  url: SITE_URL,
  description:
    "Play real pro tennis rallies, paused right before contact. Pick your shot on the court and see what the pro actually did.",
  applicationCategory: "GameApplication",
  genre: ["Sports", "Quiz", "Tennis"],
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript and HTML5 video",
  isAccessibleForFree: true,
  inLanguage: "en",
  image: `${SITE_URL}/opengraph-image`,
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  author: {
    "@type": "Person",
    name: "Nishil Faldu",
    url: "https://github.com/nishilfaldu",
  },
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <RallyApp />
    </>
  );
}
