import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  firstQuoteError,
  prefillQuote,
  quoteFailureMessage,
  quoteFieldErrors,
  scopeOptions,
} from "./quote-form.ts";

const catalog = [
  { slug: "real-estate", deliverables: ["Aerial listing stills", "Matterport", "Listing film on request"] },
  { slug: "construction", deliverables: ["Scheduled progress stills"] },
];

describe("quote prefill", () => {
  it("maps each audience query to a service", () => {
    assert.deepEqual(prefillQuote("?for=brokers"), {
      audience: "brokers",
      mission: "real-estate",
      package: "",
    });
    assert.equal(prefillQuote("?for=property-managers").mission, "inspections");
    assert.equal(prefillQuote("?for=contractors").mission, "construction");
    assert.equal(prefillQuote("?for=insurers").mission, "damage");
    assert.equal(prefillQuote("?for=municipal").mission, "events");
  });

  it("keeps mission and package query values", () => {
    const filled = prefillQuote("?for=brokers&mission=mapping&package=Orthomosaic");
    assert.equal(filled.audience, "brokers");
    assert.equal(filled.mission, "mapping");
    assert.equal(filled.package, "Orthomosaic");
  });
});

describe("quote errors", () => {
  it("names the first missing field in plain words", () => {
    const errors = quoteFieldErrors({ audience: "", location: "", name: "", email: "" });
    assert.equal(errors.audience, "Choose who this is for.");
    assert.equal(errors.location, "Add a property address or town.");
    assert.equal(errors.name, "Add a name.");
    assert.equal(errors.email, "Add an email so Kevin can send the quote.");
    assert.equal(firstQuoteError(errors), "audience");
  });

  it("uses the approved down-state sentence and the confirmed number", () => {
    assert.equal(
      quoteFailureMessage,
      "The brief could not be sent. Please try again shortly, or email sales@baronaerial.com or call +1 (551) 332-9929.",
    );
    const contact = readFileSync(new URL("../routes/contact.tsx", import.meta.url), "utf8");
    assert.equal(contact.includes("+1 (551) 332-9929"), true);
    assert.equal(contact.includes("tel:+15513329929"), true);
    assert.equal(contact.includes("551-332-9929"), false);
    assert.equal(contact.includes("sales@baronaerial.com"), true);
    assert.equal(contact.includes("mailto:"), true);
    assert.equal(contact.includes("Matterport"), false);
    assert.equal(contact.includes("virtual tour"), false);
    assert.equal(contact.includes("walkthrough"), false);
  });
});

describe("quote scope", () => {
  it("drops interior tour options from the chosen service", () => {
    assert.deepEqual(scopeOptions("real-estate", catalog), [
      "Aerial listing stills",
      "Listing film on request",
    ]);
  });
});
