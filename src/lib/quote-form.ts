export const quoteAudiences = [
  { id: "brokers", label: "Brokers and Agents", mission: "real-estate" },
  { id: "property-managers", label: "Property Managers", mission: "inspections" },
  { id: "contractors", label: "Contractors and Developers", mission: "construction" },
  { id: "insurers", label: "Insurers and Adjusters", mission: "damage" },
  { id: "municipal", label: "Municipal and Public Agencies", mission: "events" },
  { id: "other", label: "Other", mission: "" },
] as const;

export type QuoteAudienceId = (typeof quoteAudiences)[number]["id"];

export const quoteSuccessMessage =
  "You'll get a scope and quote back once the site is reviewed.";

export const quoteFailureMessage =
  "The brief could not be sent. Please try again shortly, or email sales@baronaerial.com or call +1 (551) 332-9929.";

export const quoteFieldOrder = ["audience", "location", "name", "email"] as const;

const interiorOption = /matterport|virtual tour|walkthrough|interior/i;

export function prefillQuote(search: string) {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const forValue = params.get("for")?.trim() ?? "";
  const missionValue = params.get("mission")?.trim() ?? "";
  const packageValue = params.get("package")?.trim() ?? "";
  const audience = quoteAudiences.find((item) => item.id === forValue);
  const missionFromQuery = /^[a-z0-9-]+$/.test(missionValue) ? missionValue : "";
  return {
    audience: audience?.id ?? "",
    mission: missionFromQuery || audience?.mission || "",
    package: packageValue,
  };
}

export function scopeOptions(
  mission: string,
  catalog: readonly { slug: string; deliverables: readonly string[] }[],
) {
  const service = catalog.find((item) => item.slug === mission);
  return (service?.deliverables ?? []).filter((item) => !interiorOption.test(item));
}

export function quoteFieldErrors(input: {
  audience: string;
  location: string;
  name: string;
  email: string;
}) {
  const errors: Record<string, string> = {};
  if (!input.audience.trim()) errors.audience = "Choose who this is for.";
  if (!input.location.trim()) errors.location = "Add a property address or town.";
  if (!input.name.trim()) errors.name = "Add a name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()))
    errors.email = "Add an email so Kevin can send the quote.";
  return errors;
}

export function firstQuoteError(errors: Record<string, string>) {
  return quoteFieldOrder.find((field) => errors[field]);
}
