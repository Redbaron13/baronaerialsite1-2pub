const ORIGIN = "https://baronaerial.com";

export const HOME_TITLE = "See the Whole Property from Above | Baron Aerial Media";
export const QUOTE_TITLE = "Get a Quote | Baron Aerial Media";

export function pageTitle(page: string) {
  return `${page} | Baron Aerial Media`;
}

function titleText(title: string) {
  return title.replaceAll(" — ", " | ").replaceAll("—", " | ");
}

function descriptionText(description: string) {
  return description.replaceAll(" — ", ", ").replaceAll("—", ", ");
}

export function seo({
  title,
  description,
  path,
  image = "/brand/social-card.jpg",
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: string;
}) {
  const safeTitle = titleText(title);
  const safeDescription = descriptionText(description);
  const url = new URL(path === "/" ? path : path.replace(/\/$/, ""), ORIGIN).href;
  return {
    meta: [
      { title: safeTitle },
      { name: "description", content: safeDescription },
      { property: "og:title", content: safeTitle },
      { property: "og:description", content: safeDescription },
      { property: "og:url", content: url },
      { property: "og:type", content: type },
      { property: "og:image", content: new URL(image, ORIGIN).href },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
export const businessSchema = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "Baron Aerial Media",
  legalName: "Baron Aerial Media LLC",
  url: ORIGIN,
  image: ORIGIN + "/brand/social-card.jpg",
  description:
    "Aerial imaging, visual documentation and photogrammetry. Serving New Jersey, New York, and the Northeast.",
  areaServed: ["New Jersey", "New York", "Northeast"],
  telephone: "+1 (551) 332-9929",
};
