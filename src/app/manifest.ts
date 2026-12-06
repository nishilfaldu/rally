import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "rally — Where would a pro hit it?",
    short_name: "rally",
    description:
      "Real pro tennis rallies, paused right before contact. Pick your shot on the court and see what the pro actually did.",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F2EB",
    theme_color: "#F5F2EB",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
