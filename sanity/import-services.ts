import type { SanityClient } from "@sanity/client";
import { defaultServices } from "../src/data/site-defaults.ts";

// Published revisions before the one-time import, in the new card order.
// Preserve all six document IDs and their histories.
export const originalCards = [
  ["Installation électrique", "cATlFJnNRJCcLgaPw8rgC4"],
  ["Rénovation & mise aux normes", "222PETl4BrGY9MPpBrOb1N"],
  ["Dépannage & urgences", "cATlFJnNRJCcLgaPw8rVNs"],
  ["Tableau électrique", "222PETl4BrGY9MPpBrOajC"],
  ["Aménagement d'intérieur", "cATlFJnNRJCcLgaPw8rUOE"],
  ["Diagnostic & sécurité", "cATlFJnNRJCcLgaPw8rUcS"],
];

interface ExistingService {
  _id: string;
  _rev: string;
  name: string;
}

export function serviceImport(
  client: SanityClient,
  documents: ExistingService[],
) {
  if (
    documents.some(
      (doc) => doc._id.startsWith("drafts.") || doc._id.startsWith("versions."),
    )
  ) {
    throw new Error(
      "Un service a un brouillon ou une version en attente. Vérifiez les fiches avant l’import.",
    );
  }
  const cards = originalCards.map(([name, rev]) =>
    documents.find((doc) => doc.name === name && doc._rev === rev),
  );
  if (documents.length !== cards.length || cards.includes(undefined)) {
    throw new Error(
      "Le catalogue a déjà été importé ou modifié. Vérifiez les services publiés.",
    );
  }

  const transaction = client.transaction();
  defaultServices.forEach((service, index) => {
    const fields = { ...service, order: (index + 1) * 10 };
    const previous = cards[index];
    if (previous) {
      transaction.patch(previous._id, (patch) =>
        patch.ifRevisionId(previous._rev).set(fields),
      );
    } else {
      transaction.create({
        _type: "service",
        _id: `service-courant-${fields.order}`,
        ...fields,
      });
    }
  });
  return transaction;
}

export async function publishServices(client: SanityClient) {
  const documents = await client.fetch<ExistingService[]>(
    '*[_type == "service"]{_id, _rev, name}',
    {},
    { perspective: "raw" },
  );
  await serviceImport(client, documents).commit();
}
