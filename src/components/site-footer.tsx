import { Link } from "@tanstack/react-router";
import { BrandMark } from "@/components/brand-mark";
import { TrademarkText } from "@/components/trademark";
import { brand, nav, primaryCta } from "@/data/site";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { build, buildLabel, commitUrl } from "@/lib/build-info";

export function SiteFooter({ tone }: { tone?: "dark" | "light" }) {
  const { theme } = useTheme();
  const light = (tone ?? theme) === "light";
  return (
    <footer
      className={cn(
        "border-t max-lg:pb-24",
        light ? "border-paper-line bg-paper text-ink-muted" : "border-line/80 bg-ink text-muted",
      )}
    >
      <div className="site-container grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-1">
          <Link to="/" aria-label="Baron Aerial Media home" className="inline-flex">
            <BrandMark onDark={!light} withTagline />
          </Link>
          <p className="mt-3 font-display text-sm tracking-wide text-green-deep">
            <TrademarkText text={brand.tagline} />
          </p>
          <p className="mt-4 max-w-xs text-sm leading-relaxed">
            Planned aerial media and visual documentation. Owner-operated. Flights are supervised by
            Kevin M. Baron, an FAA Part 107 certified remote pilot. Serving New Jersey, New York,
            and the Northeast.
          </p>
        </div>
        <div>
          <p className={cn("mb-3 font-display text-sm font-semibold", light ? "text-ink-text" : "text-fg")}>
            Explore
          </p>
          <ul className="grid gap-2 text-sm">
            {nav.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="hover:text-green">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className={cn("mb-3 font-display text-sm font-semibold", light ? "text-ink-text" : "text-fg")}>
            Plan
          </p>
          <ul className="grid gap-2 text-sm">
            <li>
              <Link to="/mission-planner" className="hover:text-green">
                Mission Planner
              </Link>
            </li>
            <li>
              <Link to={primaryCta.to} className="hover:text-green">
                {primaryCta.label}
              </Link>
            </li>
            <li>
              <Link to="/trust" className="hover:text-green">
                Airspace + Compliance
              </Link>
            </li>
            <li>
              <Link to="/trust" className="hover:text-green">
                Trust + Safety
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className={cn("mb-3 font-display text-sm font-semibold", light ? "text-ink-text" : "text-fg")}>
            Legal
          </p>
          <ul className="grid gap-2 text-sm">
            <li>
              <Link to="/privacy" className="hover:text-green">
                Privacy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-green">
                Terms
              </Link>
            </li>
            <li>
              <Link to="/accessibility" className="hover:text-green">
                Accessibility
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div
        className={cn(
          "site-container flex flex-wrap items-center justify-between gap-3 border-t py-5 text-xs",
          light ? "border-paper-line" : "border-line/80",
        )}
      >
        <p>
          © {new Date().getFullYear()} Baron Aerial Media LLC. All rights reserved.
        </p>
        <p>
          FAA Part 107 certified pilot · Serving New Jersey, New York, and the Northeast.
        </p>
        <a href="tel:+15513329929" className="inline-flex min-h-11 items-center hover:text-green">
          {brand.phone}
        </a>
        <p className="w-full font-mono text-[11px] opacity-60" data-build={build.sha ?? build.short}>
          {commitUrl ? (
            <a href={commitUrl} className="hover:text-green" rel="noreferrer" target="_blank">
              {buildLabel}
            </a>
          ) : (
            buildLabel
          )}
          {build.env.startsWith("preview") ? ` · PREVIEW${build.branch ? ` · ${build.branch}` : ""}` : null}
        </p>
      </div>
    </footer>
  );
}
