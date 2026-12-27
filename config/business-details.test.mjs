import test from "node:test";
import assert from "node:assert/strict";
import { businessDetails } from "../src/lib/business-details.ts";

const settings = { phone: "06 14 81 27 13", siret: "999 368 145 00010" };

test("home page lists exactly the services displayed, in the same order", () => {
  const services = [
    { name: "Dépannage", description: "Recherche de panne" },
    { name: "Installation", description: "Éclairage" },
  ];
  const details = businessDetails(settings, services, "Accueil");
  assert.equal(details.description, "Accueil");
  assert.equal(details.legalName, "COURANT.");
  assert.equal(details.telephone, "+33614812713");
  assert.deepEqual(details.identifier, {
    "@type": "PropertyValue", propertyID: "SIRET", value: "99936814500010",
  });
  assert.deepEqual(details.hasOfferCatalog.itemListElement, services.map(service => ({
    "@type": "Offer", itemOffered: { "@type": "Service", ...service },
  })));
});

test("legal pages omit the catalog and never describe the business with legal metadata", () => {
  const details = businessDetails(settings, undefined, "Mentions légales");
  assert.equal(details.description, undefined);
  assert.equal(details.hasOfferCatalog, undefined);
});

test("empty catalog and invalid SIRET are omitted, international numbers stay valid", () => {
  for (const phone of ["+33 (0)6 14 81 27 13", "0033614812713", "+33 6 14 81 27 13"]) {
    const details = businessDetails({ phone, siret: "" }, [], "Accueil");
    assert.equal(details.telephone, "+33614812713");
    assert.equal(details.hasOfferCatalog, undefined);
    assert.equal(details.identifier, undefined);
  }
});
