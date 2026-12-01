import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { HOME_TITLE, pageTitle, QUOTE_TITLE, seo } from "../lib/seo.ts";

const tagline = "Altitude Changes Everything™";
const altTagline = "From Rooftops to Bottomlines™";

function read(path: string) {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

const site = read("./site.ts");
const manifest = JSON.parse(read("../../public/site.webmanifest")) as { description: string };

describe("locked slogans", () => {
  it("stores each slogan once, with no exclamation mark and no split Bottom Lines", () => {
    assert.equal(site.split(tagline).length - 1, 1);
    assert.equal(site.split(altTagline).length - 1, 1);
    assert.equal(site.includes("Altitude Changes Everything!"), false);
    assert.equal(site.includes("Everything!"), false);
    assert.equal(site.includes("Bottom Lines"), false);
    assert.equal(site.includes("Bottom lines"), false);
  });

  it("stores the confirmed public number in one format", () => {
    assert.match(site, /phone: "\+1 \(551\) 332-9929"/);
    assert.equal(site.includes("551-332-9929"), false);
    assert.equal(/tel:/.test(site), false);
  });

  it("keeps header nav as Work, Services, About", () => {
    const nav = site.slice(site.indexOf("export const nav"), site.indexOf("] as const;", site.indexOf("export const nav")));
    assert.match(nav, /to: "\/work", label: "Work"/);
    assert.match(nav, /to: "\/capabilities", label: "Services"/);
    assert.match(nav, /to: "\/about", label: "About"/);
    assert.equal(nav.includes("/trust"), false);
    assert.equal(nav.includes("Capabilities"), false);
    assert.ok(nav.indexOf("/work") < nav.indexOf("/capabilities"));
    assert.ok(nav.indexOf("/capabilities") < nav.indexOf("/about"));
  });

  it("locks the quote CTA label in site data", () => {
    assert.equal(site.split('label: "Get a Quote"').length - 1, 1);
    assert.match(site, /to: "\/contact"/);
  });

  it("puts the plain tagline in the web manifest", () => {
    assert.equal(manifest.description.includes(tagline), true);
    assert.equal(manifest.description.includes("Everything!"), false);
  });
});

describe("site chrome copies", () => {
  const chrome = [
    "../components/site-header.tsx",
    "../components/site-footer.tsx",
    "../components/cta-band.tsx",
    "../components/mobile-quote-bar.tsx",
  ];

  it("uses the shared quote CTA and does not keep Plan a Mission", () => {
    for (const file of chrome) {
      const text = read(file);
      assert.equal(text.includes("primaryCta"), true, file);
      assert.equal(text.includes("Plan a Mission"), false, file);
      assert.equal(text.includes("Plan a Drone Mission"), false, file);
    }
  });

  it("moves Airspace + Compliance into the footer and drops staff, insured, and price copy", () => {
    const footer = read("../components/site-footer.tsx");
    assert.equal(footer.includes("Airspace + Compliance"), true);
    assert.equal(footer.includes("Trust + Safety"), true);
    assert.equal(footer.includes("Insured"), false);
    assert.equal(footer.includes("/staff/"), false);
    assert.equal(/\$\d/.test(footer), false);
  });
});

const waiverLine =
  "If your site needs an FAA waiver or airspace authorization, the request goes in before flight day.";

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts")) out.push(path);
  }
  return out;
}

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcFiles = walk(srcDir);

describe("public phone", () => {
  it("uses only the confirmed format outside tel hrefs", () => {
    const formatted = "+1 (551) 332-9929";
    const phoneFiles = srcFiles.filter(
      (file) =>
        file.endsWith("/data/site.ts") ||
        file.endsWith("/lib/seo.ts") ||
        file.endsWith("/lib/quote-form.ts") ||
        file.includes("/routes/") ||
        file.includes("/components/"),
    );
    for (const file of phoneFiles) {
      const stripped = readFileSync(file, "utf8")
        .replaceAll("tel:+15513329929", "")
        .replaceAll(formatted, "");
      assert.equal(/551[\s)._-]*332/.test(stripped), false, file);
    }
    assert.equal(read("../components/site-header.tsx").includes("tel:+15513329929"), true);
    assert.equal(read("../components/site-header.tsx").includes("{brand.phone}"), true);
    assert.equal(read("../components/site-footer.tsx").includes("tel:+15513329929"), true);
    assert.equal(read("../components/site-footer.tsx").includes("{brand.phone}"), true);
    assert.equal(read("../lib/seo.ts").includes(`telephone: "${formatted}"`), true);
    assert.equal(read("../components/mobile-quote-bar.tsx").includes(">Call<"), true);
  });
});

describe("Part 107 chrome wording", () => {
  it("keeps the data label and swaps only the eyebrow and footer lines", () => {
    assert.match(site, /part107: "FAA Part 107 Remote Pilot"/);
    const home = read("../routes/index.tsx").replace(/\s+/g, " ");
    const footer = read("../components/site-footer.tsx").replace(/\s+/g, " ");
    assert.equal(home.includes("{brand.part107}"), false);
    assert.equal(
      home.includes("FAA Part 107 certified pilot · Serving New Jersey, New York, and the Northeast"),
      true,
    );
    assert.equal(
      home.includes("FAA Part 107 certified pilot · Serving New Jersey, New York, and the Northeast."),
      false,
    );
    assert.equal(footer.includes("{brand.part107}"), false);
    assert.equal(
      footer.includes(
        "Planned aerial media and visual documentation. Owner-operated. Flights are run by an FAA Part 107 certified remote pilot. Serving New Jersey, New York, and the Northeast.",
      ),
      true,
    );
    assert.equal(
      footer.includes("FAA Part 107 certified pilot · Serving New Jersey, New York, and the Northeast."),
      true,
    );
  });
});

describe("hero film", () => {
  const hero = read("../components/hero-film.tsx");

  it("keeps the full film as a static file that does not preload", () => {
    assert.match(hero, /src=\{FILM\}|hero-v4\.1-full-1080p\.mp4/);
    assert.match(hero, /preload="none"/);
    assert.match(hero, /preload="metadata"/);
    assert.match(hero, /Watch the Film/);
    assert.equal(hero.toLowerCase().includes("r2"), false);
    assert.equal(hero.includes("muted"), true);
  });
});

describe("claims and titles", () => {
  it("drops held-waiver claims and Insured from client source", () => {
    const trustLead =
      "Baron Aerial Media is owner-operated and serves New Jersey, New York, and the Northeast. The business is insured. New York work will comply with New York State insurance rules. Flights are run by an FAA Part 107 certified remote pilot. Flights go only when the environment, authorization, and requested deliverables line up.";
    for (const file of srcFiles) {
      const text = readFileSync(file, "utf8");
      assert.equal(text.includes("SGI Waiver"), false, file);
      assert.equal(text.includes("Part 107 Waiver"), false, file);
      if (file.endsWith("/trust.tsx")) {
        const collapsed = text.replace(/\s+/g, " ");
        assert.equal(collapsed.includes(trustLead), true, file);
        const rest = collapsed.replace(trustLead, "");
        assert.equal(/\binsured\b/i.test(rest), false, file);
        assert.equal(rest.includes("Fully insured"), false, file);
        assert.equal(rest.includes("licensed and insured"), false, file);
      } else {
        assert.equal(text.includes("Insured"), false, file);
        assert.equal(/\binsured\b/i.test(text), false, file);
      }
    }
  });

  it("uses the approved Trust lead and no other insurance claim", () => {
    const trustLead =
      "Baron Aerial Media is owner-operated and serves New Jersey, New York, and the Northeast. The business is insured. New York work will comply with New York State insurance rules. Flights are run by an FAA Part 107 certified remote pilot. Flights go only when the environment, authorization, and requested deliverables line up.";
    const trust = read("../routes/trust.tsx").replace(/\s+/g, " ");
    const start = trust.indexOf("Baron Aerial Media is owner-operated and serves");
    const end = trust.indexOf(" line up.", start);
    assert.equal(trust.slice(start, end + " line up.".length), trustLead);
    assert.equal(trust.includes("Fully insured"), false);
    assert.equal(trust.includes("licensed and insured"), false);
    assert.equal(trust.includes("certificate on request"), false);
    assert.equal(trust.includes("COI"), false);
  });

  it("keeps the Part 107 rule table and the approved waiver sentence", () => {
    assert.match(site, /14 CFR 107\.31/);
    assert.match(site, /14 CFR 107\.51/);
    assert.equal(site.includes(waiverLine), true);
    assert.equal(read("../routes/about.tsx").includes(waiverLine), true);
  });

  it("uses the approved document titles and strips em dashes from title and meta", () => {
    assert.equal(HOME_TITLE, "See the Whole Property from Above | Baron Aerial Media");
    assert.equal(QUOTE_TITLE, "Get a Quote | Baron Aerial Media");
    assert.equal(pageTitle("Trust + Safety"), "Trust + Safety | Baron Aerial Media");
    assert.equal(pageTitle("Hainesport Residential Listing"), "Hainesport Residential Listing | Baron Aerial Media");
    const meta = seo({
      title: "Work — Baron Aerial Media",
      description: "Listings — planned against the site.",
      path: "/work",
    });
    assert.equal(meta.meta.find((item) => "title" in item && item.title)?.title, "Work | Baron Aerial Media");
    const description = meta.meta.find((item) => "name" in item && item.name === "description");
    assert.equal(description && "content" in description ? description.content : "", "Listings, planned against the site.");
    assert.equal(JSON.stringify(meta).includes("—"), false);
    for (const file of srcFiles.filter((path) => path.includes("/routes/"))) {
      assert.equal(readFileSync(file, "utf8").includes(" — Baron Aerial Media"), false, file);
    }
  });

  it("renames the listing to Hainesport and keeps a permanent redirect", () => {
    assert.match(site, /slug: "hainesport-listing"/);
    assert.match(site, /jobId: "BAM-HAINESPORT-LISTING"/);
    assert.match(site, /\/media\/hainesport-curb\.webp/);
    assert.equal(/bancroft/i.test(site), false);
    const manifestText = read("./assets.manifest.json");
    assert.match(manifestText, /\/media\/hainesport-curb\.webp/);
    assert.match(manifestText, /\/media\/hainesport-aerial\.webp/);
    assert.equal(/bancroft/i.test(manifestText), false);
    const route = read("../routes/work.$slug.tsx");
    assert.match(route, /"bancroft-listing": "hainesport-listing"/);
    assert.match(route, /statusCode: 301/);
    const sitemap = read("../../public/sitemap.xml");
    assert.equal(sitemap.includes("/work/hainesport-listing"), true);
    assert.equal(/bancroft/i.test(sitemap), false);
    for (const file of srcFiles) {
      if (file.endsWith("work.$slug.tsx")) continue;
      assert.equal(/bancroft/i.test(readFileSync(file, "utf8")), false, file);
    }
  });
});
