import { QUOTE_TITLE, seo } from "@/lib/seo";
import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PageHero, PageShell } from "@/components/page-shell";
import { disclaimer, services } from "@/data/site";
import {
  firstQuoteError,
  prefillQuote,
  quoteAudiences,
  quoteFailureMessage,
  quoteFieldErrors,
  quoteSuccessMessage,
  scopeOptions,
  type QuoteAudienceId,
} from "@/lib/quote-form";
import { submitBrief } from "@/lib/submit-brief";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/contact")({
  component: ContactPage,
  head: () =>
    seo({
      title: QUOTE_TITLE,
      description: "A short mission-discovery brief: objective, site, airspace, and deliverables.",
      path: "/contact",
    }),
});

const SUBMIT_TIMEOUT_MS = 20000;

function ContactPage() {
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const initial = prefillQuote(searchStr);
  const [audience, setAudience] = useState(initial.audience);
  const [mission, setMission] = useState(initial.mission);
  const [packageChoice, setPackageChoice] = useState(initial.package);
  const [deliverables, setDeliverables] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [down, setDown] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const fields = useRef<Record<string, HTMLElement | null>>({});
  const submissionId = useRef("");

  useEffect(() => {
    if (!submissionId.current) submissionId.current = crypto.randomUUID();
    const fromLink = prefillQuote(searchStr);
    if (fromLink.audience) setAudience(fromLink.audience);
    if (fromLink.mission) setMission(fromLink.mission);
    if (fromLink.package) setPackageChoice(fromLink.package);
    const options = scopeOptions(fromLink.mission, services);
    if (fromLink.package && options.includes(fromLink.package)) setDeliverables([fromLink.package]);
  }, [searchStr]);

  function focusFirst(next: Record<string, string>) {
    const key = firstQuoteError(next);
    if (key) fields.current[key]?.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const nextErrors = quoteFieldErrors({
      audience,
      location: String(data.get("location") || ""),
      name: String(data.get("name") || ""),
      email: String(data.get("email") || ""),
    });
    setErrors(nextErrors);
    setDown(false);
    if (Object.keys(nextErrors).length) {
      setStatus("err");
      focusFirst(nextErrors);
      return;
    }
    const audienceLabel =
      quoteAudiences.find((item) => item.id === audience)?.label ?? "Other";
    setStatus("sending");
    try {
      const res = await Promise.race([
        submitBrief({
          data: {
            submissionId: submissionId.current,
            gotcha: String(data.get("_gotcha") || ""),
            missionType: audienceLabel,
            mission,
            package: packageChoice,
            location: String(data.get("location") || ""),
            timing: "",
            siteDetail: "",
            airspace: "",
            targetDate: String(data.get("target_date") || ""),
            deliverables,
            usage: String(data.get("usage") || ""),
            budget: "",
            name: String(data.get("name") || ""),
            email: String(data.get("email") || ""),
            phone: String(data.get("phone") || ""),
            company: String(data.get("company") || ""),
          },
        }),
        new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("timeout")), SUBMIT_TIMEOUT_MS);
        }),
      ]);
      if ("conflict" in res && res.conflict) submissionId.current = crypto.randomUUID();
      if (res.ok) {
        setStatus("ok");
        setDown(false);
      } else if (res.fields && Object.keys(res.fields).length) {
        const serverErrors: Record<string, string> = {};
        for (const [key, messages] of Object.entries(res.fields)) {
          const message = Array.isArray(messages) ? messages[0] : "";
          if (message) serverErrors[key === "missionType" ? "audience" : key] = message;
        }
        setErrors(serverErrors);
        setStatus("err");
        setDown(false);
        focusFirst(serverErrors);
      } else {
        setStatus("err");
        setDown(true);
      }
    } catch (error) {
      console.error("[mission-brief] Submission failed.", error);
      setStatus("err");
      setDown(true);
    }
  }

  const options = scopeOptions(mission, services);

  return (
    <PageShell tone="light">
      <PageHero
        eyebrow="Mission discovery"
        title="Send the site and what you need to see."
        lead="This brief is built for real mission planning: objective, site, airspace, and deliverables, not just a name and email."
      />

      <section className="site-container pb-20">
        {status === "ok" ? (
          <div
            role="status"
            aria-live="polite"
            className="max-w-xl rounded-xl bg-fg p-8 shadow-[0_0_0_1px_var(--color-paper-line)]"
          >
            <h2 className="text-3xl">The brief is in.</h2>
            <p className="mt-3 text-ink-muted">{quoteSuccessMessage}</p>
          </div>
        ) : (
          <form
            ref={formRef}
            onSubmit={onSubmit}
            noValidate
            className="max-w-xl rounded-xl bg-fg p-6 shadow-[0_0_0_1px_var(--color-paper-line)] md:p-8"
          >
            <input
              type="text"
              name="_gotcha"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
            />
            <p className="sr-only">Leave this field empty</p>

            <div className="grid gap-5">
              <Field
                label="Who is this for?"
                htmlFor="audience"
                error={errors.audience}
              >
                <select
                  id="audience"
                  name="audience"
                  className="field-input min-h-11"
                  value={audience}
                  aria-invalid={errors.audience ? true : undefined}
                  ref={(node) => {
                    fields.current.audience = node;
                  }}
                  onChange={(event) => {
                    const id = event.target.value as QuoteAudienceId | "";
                    setAudience(id);
                    const match = quoteAudiences.find((item) => item.id === id);
                    setMission(match?.mission ?? "");
                    setDeliverables([]);
                  }}
                >
                  <option value="">Select one</option>
                  {quoteAudiences.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Property address or town"
                htmlFor="location"
                error={errors.location}
              >
                <input
                  id="location"
                  name="location"
                  autoComplete="street-address"
                  required
                  aria-invalid={errors.location ? true : undefined}
                  ref={(node) => {
                    fields.current.location = node;
                  }}
                  className="field-input min-h-11"
                />
              </Field>

              <Field label="Name" htmlFor="name" error={errors.name}>
                <input
                  id="name"
                  name="name"
                  autoComplete="name"
                  required
                  aria-invalid={errors.name ? true : undefined}
                  ref={(node) => {
                    fields.current.name = node;
                  }}
                  className="field-input min-h-11"
                />
              </Field>

              <Field label="Email" htmlFor="email" error={errors.email}>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  aria-invalid={errors.email ? true : undefined}
                  ref={(node) => {
                    fields.current.email = node;
                  }}
                  className="field-input min-h-11"
                />
              </Field>

              <Field label="Phone" htmlFor="phone" hint="Fastest way to get a quote.">
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  aria-describedby="phone-hint"
                  className="field-input min-h-11"
                />
              </Field>
            </div>

            <details className="mt-6 rounded-lg border border-paper-line px-4 py-2">
              <summary className="min-h-11 cursor-pointer py-3 font-display text-sm font-semibold text-ink-text">
                Add project details (optional)
              </summary>
              <div className="grid gap-5 pb-4">
                <Field label="Target date or deadline" htmlFor="target-date">
                  <input id="target-date" name="target_date" className="field-input min-h-11" />
                </Field>
                {options.length ? (
                  <fieldset>
                    <legend className="mb-2 font-display text-sm font-semibold text-ink-text">
                      Which deliverables do you want?
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {options.map((item) => {
                        const on = deliverables.includes(item);
                        return (
                          <label
                            key={item}
                            className={cn(
                              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill px-4 font-display text-sm font-semibold",
                              on ? "bg-green-deep text-fg" : "bg-paper-2 text-ink-muted",
                            )}
                          >
                            <input
                              type="checkbox"
                              className="size-4 accent-green-deep"
                              checked={on}
                              onChange={() =>
                                setDeliverables((current) =>
                                  on ? current.filter((entry) => entry !== item) : [...current, item],
                                )
                              }
                            />
                            {item}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ) : null}
                <Field label="What should the imagery help you decide?" htmlFor="usage">
                  <textarea id="usage" name="usage" rows={3} className="field-input" />
                </Field>
                <Field label="Company or organization" htmlFor="company">
                  <input
                    id="company"
                    name="company"
                    autoComplete="organization"
                    className="field-input min-h-11"
                  />
                </Field>
              </div>
            </details>

            <div className="mt-6">
              <Button type="submit" disabled={status === "sending"} className="min-h-11">
                {status === "sending" ? "Sending" : "Send Quote Request"}
              </Button>
              <p className="mt-3 text-sm text-paper-muted">No obligation.</p>
              <p className="mt-3 text-sm text-paper-muted">{disclaimer}</p>
            </div>

            {down ? <QuoteFailure /> : null}
          </form>
        )}
      </section>
    </PageShell>
  );
}

function QuoteFailure() {
  const email = "sales@baronaerial.com";
  const phone = "+1 (551) 332-9929";
  const [beforeEmail, afterEmail] = quoteFailureMessage.split(email);
  const [between, afterPhone] = afterEmail.split(phone);
  return (
    <p role="alert" className="mt-4 text-sm text-red-700">
      {beforeEmail}
      <a className="underline" href={`mailto:${email}`}>
        {email}
      </a>
      {between}
      <a className="underline" href="tel:+15513329929">
        {phone}
      </a>
      {afterPhone}
    </p>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <label htmlFor={htmlFor} className="font-display text-sm font-semibold text-ink-text">
        {label}
      </label>
      {children}
      {hint ? (
        <p id="phone-hint" className="text-sm text-paper-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
