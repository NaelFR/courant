# Contenu du site dans Sanity

Ouvrir `/admin` et se connecter au projet Sanity.

- **Informations de l’entreprise** : fiche unique pour le téléphone, le mail,
  l’adresse, les spécialités, le SIRET et l’année du pied de page. Les coordonnées
  actuelles sont préremplies à la première ouverture. Cliquer sur **Publish** pour
  les utiliser sur le site.
- **Service** : nom, description, icône, liste
  d’exemples et ordre d’affichage (le plus petit nombre en premier).
- **Avis client** : note entière de 1 à 5, texte, auteur, ville, type de prestation
  et ordre d’affichage. Seuls les avis publiés sont affichés. La section reste
  masquée tant qu’aucun avis n’est publié.
- **Réalisation** : titre, photo, description de la photo (texte alternatif) et
  ordre d’affichage. La galerie utilise uniquement les réalisations publiées avec
  une photo disponible dans Sanity. Sans description, le titre sert de texte
  alternatif. À ordre égal, les plus récentes apparaissent en premier. La section
  est masquée tant qu’aucune réalisation avec photo n’est publiée. Les images
  locales de `src/assets/works` ne sont plus utilisées par la galerie.

Les services et les coordonnées actuels servent de valeurs de départ tant
qu’aucun service ou paramètre n’est publié. Dès qu’un premier service est publié,
seuls les services Sanity sont affichés.

## Mes services

Les six premières fiches publiées dans l’ordre d’affichage apparaissent
en cartes. Les suivantes sont des lignes dépliables sous **Mes autres
services**. Pour déplacer une fiche, changer son ordre, puis publier.
Les valeurs initiales vont de 10 à 130 par pas de 10.

### Import unique des 13 services de Cédric

Après le déploiement du Studio mis à jour, ouvrir **Service → Installation
électrique** et le menu **⋯** en haut de la fiche. Choisir **Importer les
13 services**, puis **Publier les 13 services**. Le compte connecté doit
pouvoir publier dans le dataset de production. Une prévisualisation du
Studio utilise également ce dataset.

Les six fiches sont mises à jour en conservant leurs identifiants. Les fiches
« Aménagement d'intérieur » et « Diagnostic & sécurité » sont réutilisées
pour l’éclairage et l’électricité professionnelle. Sept fiches sont créées.
L’import utilise une seule transaction. Il s’arrête si les révisions d’origine
ont changé, si le nombre de fiches a changé ou si un brouillon ou une version
en attente est détecté. L’action disparaît après l’import.

Vérifier les 13 fiches dans le Studio, puis relancer le déploiement Cloudflare
pour afficher le nouveau catalogue et actualiser les données structurées.

## Photo du Hero

Dans **Informations de l’entreprise → Entreprise → Photo du Hero**, importer
une photo et saisir son texte alternatif. Placer le point focal sur le visage
et ajuster le recadrage en tenant compte du badge en bas à gauche. Le site
affiche un cadre de 14:13 (idéalement 1 400 × 1 300 px ou plus).
Le fond Sable fait partie du portrait par défaut. Les photos importées
conservent leur propre fond.

Pour retrouver le portrait Sable de Cédric, retirer la photo du champ.
Dans les deux cas, publier la fiche et reconstruire le site.

## Publication

Le site Astro est statique : les données publiées sont lues à la compilation
(`npm run build`). Après une modification dans le Studio, reconstruire et
redéployer le site pour actualiser la version publique. En développement,
recharger la page suffit. Les brouillons ne sont jamais affichés.

La [commande de connexion à Cloudflare](CLOUDFLARE.md#publications-sanity)
configure une seule fois les déploiements à chaque publication. Avant la
fusion de la PR, utiliser la cible `preview`. La fusion ne change pas la
branche du webhook. Une fois la cible `production` configurée, publier dans
le Studio suffit pour déclencher la reconstruction du site public.

## Année automatique

Laisser le champ « Année du pied de page » vide pour utiliser l’année courante.
Le navigateur actualise cette année à l’ouverture de la page, même si le dernier
build date de l’année précédente. Sans JavaScript, l’année est celle du build.
Une année renseignée dans le Studio reste fixe.

## Accès

Le frontend utilise les données publiques du dataset `production`, sans jeton.
Pour un dataset privé, il faut une lecture authentifiée côté serveur avec un
jeton non public. Les erreurs de lecture Sanity font échouer le build, pour ne
pas publier silencieusement des coordonnées obsolètes.

Dans Sanity → API → CORS origins, autoriser l’origine du Studio (par exemple
`http://localhost:4321`, ou le port indiqué par Astro) avec **Allow credentials**.

## Pages légales

Créer un document **Page légale** pour les mentions légales et un autre pour la
politique de confidentialité. Choisir la page, renseigner le titre, la date de
dernière mise à jour et le texte, puis publier. La date apparaît sous le titre au
format JJ/MM/AAAA. Une ligne vide sépare les paragraphes. Les routes et les liens du
pied de page sont générés après reconstruction uniquement pour les textes publiés
et non vides. Aucun texte juridique n’est prérempli.

## Affichage

Le header et le pied de page partagent la même navigation. Les liens vers les
avis et les réalisations apparaissent uniquement si ces sections ont du contenu.
Le téléphone du header utilise les informations de l’entreprise.

Le recadrage et le hotspot des photos Sanity sont repris dans la galerie. Les textes courants
utilisent Source Sans 3, les titres Parkinsans et les boutons Cal Sans.

Le formulaire ne dispose toujours pas de service d’envoi ; sa connexion reste à
configurer séparément.

## Préparation des brouillons

Depuis la racine du dépôt à jour, avec les dépendances installées et le
compte Sanity de Courant connecté, exécuter au choix la simulation ou la
création des brouillons.

```bash
npm run prepare:sanity
npm run prepare:sanity -- --drafts
```

La commande sans argument liste les fiches éligibles sans écriture.
L’option `--drafts` crée uniquement les brouillons manquants dans le dataset
`production`. Elle ne publie rien. Elle ignore les fiches dont la révision
a changé depuis la revue du 27 décembre 2026 ainsi que les brouillons existants.
Si un brouillon apparaît durant la transaction, la création échoue sans
écraser son contenu. Contrôler les fiches ignorées manuellement.

Dans le Studio, relire les deux descriptions de photos et les deux pages
légales. Vérifier les coordonnées, le contrat d’hébergement, les traitements
Google et les durées de conservation appliquées par l’entreprise. Remplacer
le texte entre crochets de la section 8 des mentions légales par les coordonnées
du médiateur désigné par Courant. Le Studio bloque la publication si le
marqueur est encore présent. Vérifier la date de chaque page puis publier.

Les projets de texte utilisent les [coordonnées publiques de Cloudflare](https://www.sec.gov/Archives/edgar/data/1477333/000147733326000038/cloud-20260331.htm)
et les [consignes du ministère de l’Économie sur la médiation](https://www.economie.gouv.fr/mediation-conso/vous-etes-un-professionnel/vos-principales-obligations-0).
Ils restent à valider selon la situation de Courant.
