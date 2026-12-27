import { useState } from "react";
import { useClient, type DocumentActionComponent } from "sanity";
import { originalCards, publishServices } from "./import-services";

export const ImportServicesAction: DocumentActionComponent = ({
  published,
  onComplete,
}) => {
  const client = useClient({ apiVersion: "2026-03-01" });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!originalCards.some(([, rev]) => rev === published?._rev)) return null;

  function close() {
    setConfirm(false);
    onComplete();
  }

  return {
    label: busy ? "Import en cours…" : "Importer les 13 services",
    group: ["paneActions"],
    disabled: busy,
    onHandle: () => setConfirm(true),
    dialog: confirm && {
      type: "confirm",
      message:
        "Publier les 13 services de Cédric dans le jeu de données de production ? Les 6 fiches actuelles seront mises à jour et 7 seront créées. Aménagement d’intérieur devient Éclairage intérieur et extérieur. Diagnostic & sécurité devient Électricité pour les professionnels.",
      confirmButtonText: "Publier les 13 services",
      cancelButtonText: "Annuler",
      onCancel: close,
      onConfirm: async () => {
        setConfirm(false);
        setBusy(true);
        try {
          await publishServices(client.withConfig({ useCdn: false }));
          window.alert(
            "Les 13 services ont été publiés. Relancez le déploiement Cloudflare pour actualiser le site.",
          );
        } catch (error) {
          window.alert(
            error instanceof Error
              ? error.message
              : "Vérifiez les services avant de réessayer.",
          );
        } finally {
          setBusy(false);
          close();
        }
      },
    },
  };
};
