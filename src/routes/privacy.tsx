import { pageTitle, seo } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { PageHero, PageShell } from "@/components/page-shell";
import { brand } from "@/data/site";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () =>
    seo({
      title: pageTitle("Privacy"),
      description: "How Baron Aerial Media handles inquiry and mission information.",
      path: "/privacy",
    }),
});

function PrivacyPage() {
  return (
    <PageShell tone="light">
      <PageHero
        eyebrow="Legal"
        title="Privacy Policy"
        lead={`${brand.name} collects only what is needed to respond to an inquiry and, if engaged, to plan and deliver a mission.`}
      />
      <article className="site-container prose-legal max-w-3xl pb-24 text-ink-muted">
        <h2 className="mb-3 text-2xl">What the brief collects</h2>
        <p className="mb-6">
          The mission brief may include your name, email, phone, company, project location, site
          notes, airspace constraints, requested deliverables, and optional budget. That information
          is used to evaluate feasibility and reply.
        </p>
        <h2 className="mb-3 text-2xl">How it is used</h2>
        <p className="mb-6">
          Inquiry data is used to respond, schedule, and, if you hire Baron Aerial Media, to plan the
          flight. Personal information is not sold. Aerial media of a site is captured only after a
          scoped engagement and is handled according to that agreement.
        </p>
        <h2 className="mb-3 text-2xl">Drafts and submissions</h2>
        <p className="mb-6">
          While you fill out a brief, this browser keeps a draft in session storage so a reload does
          not erase your work. Browser session-restore features may retain that draft. A successful
          submission is saved in the inquiry database. A delivery notification contains a reference
          number rather than the project details. Authorized staff use the stored brief to respond
          to your request.
        </p>
        <h2 className="mb-3 text-2xl">Retention</h2>
        <p className="mb-6">
          Briefs that do not become a mission are kept only as long as needed to complete the
          conversation. Mission files follow the retention terms in the written agreement.
        </p>
        <h2 className="mb-3 text-2xl">Contact</h2>
        <p>
          Privacy questions can be sent through the mission brief on the Contact page. Explain your
          question in the site-notes field; enter “Privacy inquiry” in the project-location field.
        </p>
      </article>
    </PageShell>
  );
}
