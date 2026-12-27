import type { Service, SiteSettings } from "../data/site-types";

function internationalPhone(phone: string) {
  const compact = phone.replace(/[\s().-]/g, "");
  return compact
    .replace(/^0033/, "+33")
    .replace(/^\+330(?=[1-9]\d{8}$)/, "+33")
    .replace(/^0(?=[1-9]\d{8}$)/, "+33");
}

export function businessDetails(
  settings: Pick<SiteSettings, "phone" | "siret">,
  services: Pick<Service, "name" | "description">[] | undefined,
  pageDescription: string,
) {
  const siret = settings.siret.replace(/\s/g, "");
  return {
    legalName: "COURANT.",
    telephone: internationalPhone(settings.phone),
    identifier: /^\d{14}$/.test(siret)
      ? { "@type": "PropertyValue", propertyID: "SIRET", value: siret }
      : undefined,
    // Only the home page describes the business and displays the catalog.
    description: services ? pageDescription : undefined,
    hasOfferCatalog: services?.length
      ? {
          "@type": "OfferCatalog",
          name: "Mes services",
          itemListElement: services.map(({ name, description }) => ({
            "@type": "Offer",
            itemOffered: { "@type": "Service", name, description },
          })),
        }
      : undefined,
  };
}
