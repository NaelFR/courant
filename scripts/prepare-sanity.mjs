import { getGlobalCliClient } from "@sanity/cli-core";
import { pathToFileURL } from "node:url";

// One-time editorial migration. Only propose changes to the exact versions reviewed.
const revisions = new Map([
  ["C1mkrY2PxEz6uTntuLncMG", "politique-de-confidentialite"],
  ["cATlFJnNRJCcLgaPw8ygUM", "mentions-legales"],
  ["U6AwZWUkiXmCettCSC24u9", "Cuisine"],
  ["C1mkrY2PxEz6uTntuLa9HU", "Salle de bain 1"],
]);

const host = `Le site est hébergé par Cloudflare, Inc.
101 Townsend Street, San Francisco, CA 94107, États-Unis
Téléphone : +1 888 993 5273
https://www.cloudflare.com/`;

export function legalText(content, phone) {
  return content
    .replaceAll("courantabc.fr", "courant-elec.fr")
    .replaceAll("06 14 81 27 19", phone.replace(/(\d{2})(?=\d)/g, "$1 "))
    .replace("Entreprise unipersonnelle à responsabilité limitée (EURL)", "Société à responsabilité limitée (SARL)")
    .replace(/Le site (?:internet )?est hébergé par :\nOVH SAS[\s\S]*?https:\/\/www\.ovhcloud\.com\//, host)
    .replace("doivent être précisées", "sont précisées")
    .replace("Tout litige relève de la compétence exclusive des tribunaux du ressort du siège social du Prestataire.",
      "Après une réclamation écrite auprès de Courant restée sans solution, vous pouvez saisir gratuitement le médiateur de la consommation dont relève l’entreprise.\n[À COMPLÉTER — nom, adresse et site internet du médiateur désigné par Courant]")
    .replace(/Elles peuvent notamment être traitées par :[\s\S]*?lorsque la communication des données est exigée par la loi\./,
      "Cédric Abou Chahine et les personnes autorisées par Courant ont accès aux demandes de devis. Google assure la transmission et l’enregistrement de ces demandes via Apps Script, Google Sheets et Gmail. Cloudflare héberge le site et Sanity diffuse les photos de réalisations. Ces prestataires peuvent traiter les données techniques nécessaires à l’affichage du site. Les autorités administratives ou judiciaires peuvent obtenir des données lorsque la loi l’exige.")
    .replace(/\nMesure d'audience et analyse de la fréquentation\nConsentement[^\n]+/, "")
    .replace("À titre de règles de conservation à mettre en place :\n", "")
    .replace("Les durées indiquées doivent être adaptées aux traitements réellement mis en œuvre. ", "")
    .replace(/L'utilisation d'autres prestataires,[\s\S]*?services effectivement utilisés\./,
      "Certains prestataires peuvent traiter des données en dehors de l’Espace économique européen. Pour connaître les destinations et les garanties applicables, vous pouvez contacter Courant à l’adresse indiquée dans cette politique.")
    .replace(/Le site n’utilise (?:pas de cookie|aucun cookie)\./,
      "Courant n’utilise pas de cookies publicitaires. La carte Google Maps ne se charge que si vous choisissez de l’afficher. Google reçoit alors votre adresse IP et peut utiliser des cookies. Vous pouvez masquer la carte à tout moment.");
}

export function prepareDrafts(records, date) {
  const drafts = [];
  const phone = records.find(d => d._id === "siteSettings")?.phone?.replace(/\s/g, "");
  for (const record of records) {
    const { _id, _rev, _createdAt, _updatedAt, _system, _originalId, ...fields } = record;
    if (_id.includes(".") || !revisions.has(_rev)) continue;
    const label = revisions.get(_rev);
    if (records.some(d => d._id === "drafts." + _id)) continue;
    if (fields._type === "legalPage" && fields.slug === label) {
      if (phone !== "0614812713") throw new Error("Vérifiez le téléphone publié avant de préparer les brouillons.");
      fields.content = legalText(fields.content, phone);
      fields.lastUpdated = date;
    } else if (fields._type === "realisation" && fields.titre === label) {
      fields.description = label === "Cuisine"
        ? "Cuisine en cours d’installation avec éclairage sous les meubles hauts et prises au-dessus du plan de travail"
        : "Salle de bains avec baignoire, meuble vasque et miroir rétroéclairé";
    } else continue;
    drafts.push({ ...fields, _id: "drafts." + _id });
  }
  return drafts;
}

export async function prepare(client, apply) {
  const records = await client.fetch(
    '*[_type in ["legalPage", "realisation"] || _id == "siteSettings"]',
    {}, { perspective: "raw" },
  );
  const drafts = prepareDrafts(records, new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date()));
  if (apply && drafts.length) {
    // create fails atomically if someone creates a draft between the read and commit.
    const tx = client.transaction();
    for (const draft of drafts) tx.create(draft);
    await tx.commit();
  }
  return drafts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apply = process.argv[2] === "--drafts";
  try {
    const client = await getGlobalCliClient({
      projectId: "aly50hmg", dataset: "production", apiVersion: "2026-03-01",
      requireUser: true, useCdn: false,
    });
    const drafts = await prepare(client, apply);
    console.log(apply ? "Brouillons créés" : "Simulation sans écriture", drafts.length);
    for (const doc of drafts) console.log("-", doc.title ?? doc.titre);
    console.log("Les fiches modifiées depuis la revue et les brouillons existants sont ignorés.");
    if (apply) console.log("Relisez les brouillons dans Sanity et complétez le médiateur avant publication.");
  } catch (error) {
    console.error(/login/i.test(error.message) ? "Connectez-vous avec npx sanity login."
      : "Préparation non confirmée. Vérifiez le téléphone, les droits et les brouillons dans Sanity.");
    process.exitCode = 1;
  }
}
