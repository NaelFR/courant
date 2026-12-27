# Déploiement Cloudflare Workers

Le projet génère un site statique dans `dist`. Le fichier `wrangler.jsonc`
configure le Worker **courant** pour servir ces fichiers. Aucun adaptateur SSR,
base de données Cloudflare ni secret applicatif n’est nécessaire.

## Build connecté au dépôt Git

Dans **Workers & Pages → courant → Settings → Build**, connecter le dépôt et
choisir la branche de production. Les libellés peuvent varier avec la langue du
tableau de bord. Configurer :

- Répertoire racine : racine du projet.
- Commande de build : `npm run build`.
- Commande de déploiement : `npx wrangler deploy`.

Dans la section **Variables and secrets du build**, ajouter les variables texte :

| Variable | Valeur |
| --- | --- |
| `PUBLIC_QUOTE_FORM_URL` | URL `/exec` du déploiement Apps Script, déjà utilisée dans `.env` |
| `PUBLIC_NOINDEX` | `true` si le site est en préproduction ; `false` pour autoriser l’indexation |
| `NODE_VERSION` | `24` |

Ces valeurs sont lues **pendant la compilation**, pas au moment des visites.
Les configurer uniquement comme bindings/variables d’exécution du Worker ne
suffit pas. Les fichiers `.env` locaux ne sont pas envoyés au dépôt.
Après un changement, relancer un build et un déploiement.

Garder `PUBLIC_NOINDEX=true` dans les paramètres de prévisualisation. Quand
Workers Builds fournit `WORKERS_CI_BRANCH`, toute branche différente de
`main` est également exclue de l’indexation par le code.

## HTTPS et vérifications du lancement

Dans la zone Cloudflare de `courant-elec.fr`, ouvrir **SSL/TLS → Edge
Certificates → Always Use HTTPS**. Cette option couvre tous les sous-domaines.
Si certains nécessitent encore HTTP, utiliser une règle de redirection limitée
au site. Vérifier que les chemins et les paramètres sont conservés.

```sh
curl -I http://courant-elec.fr/mentions-legales/
curl -I https://courant-elec.fr/page-inexistante
```

Le premier appel doit rediriger vers la même page en HTTPS. Le deuxième
doit renvoyer le statut 404 avec la page personnalisée pour une requête GET.
Le lien de secours du formulaire en HTTP ne remplace pas la redirection.

Avant d’activer l’indexation, vérifier les [brouillons Sanity](SANITY.md#préparation-des-brouillons),
la publication sur `main` et une demande de devis sur le domaine public.
Vérifier la ligne dans Sheets, sa colonne Notification et la réception du mail.
Après le build indexable, contrôler les trois URL du sitemap, puis soumettre
`https://courant-elec.fr/sitemap.xml` dans Google Search Console.

## Secrets

Les variables `PUBLIC_*` sont publiques par conception : utiliser des variables
texte ordinaires. Il n’y a pas de clé privée Sanity ou Google à ajouter dans le
site actuel. Les propriétés `SPREADSHEET_ID`, `RECIPIENT_EMAIL`, `ALLOWED_ORIGINS`
restent configurées dans Apps Script.

Pour un dépôt connecté via Workers Builds, Cloudflare gère l’authentification du
déploiement. Un token personnel n’a pas à être injecté dans le code du site.
Si un CI externe est utilisé, son token Cloudflare doit rester dans les secrets
du CI, avec les permissions minimales nécessaires au déploiement.

## Autoriser les services externes

1. **Sanity → Manage → API → CORS origins** : ajouter
   `https://courant-elec.fr` avec **Allow credentials**
   pour permettre la connexion au Studio `/admin/`.
2. **Apps Script → Paramètres du projet → Propriétés du script** : ajouter
   `https://courant-elec.fr` à `ALLOWED_ORIGINS`, en
   conservant les autres origines nécessaires et en les séparant par des virgules.
3. Tester une demande de devis depuis l’adresse publique, idéalement en navigation privée.

## Domaine canonique et indexation

Toutes les versions utilisent `https://courant-elec.fr` comme origine canonique
dans `config/seo.mjs`. Astro utilise cette valeur pour les URL canoniques, les
aperçus de partage, le JSON-LD et le sitemap. L’ancienne variable de build
`PUBLIC_SITE_URL` est ignorée et peut être supprimée.

Pendant la préparation, garder `PUBLIC_NOINDEX=true`. Le sitemap vide et la
balise `noindex` sur les pages publiques sont alors attendus. Une variable absente
ou mal orthographiée maintient aussi le site hors index.

Au lancement, définir explicitement `PUBLIC_NOINDEX=false` sur la production
uniquement, reconstruire et redéployer. Vérifier les balises canoniques,
`robots.txt` et `sitemap.xml`. Le Studio reste en `noindex`.

Le domaine canonique ne configure ni le DNS, ni les redirections, ni les textes
libres des pages légales dans Sanity.

Documentation : [Astro statique sur Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/),
[configuration Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

## Publications Sanity

Depuis le dépôt à jour, avec Node 24 et les dépendances installées
(`npm ci`), utiliser un terminal interactif sur macOS ou Linux.
La commande utilise le client Sanity du projet et télécharge la CLI
Cloudflare `cf@1.4.0` avec `npx`. Se connecter aux comptes qui gèrent
les webhooks du projet Sanity `aly50hmg` et les builds du Worker `courant`
(permission Workers CI Write). Avec plusieurs comptes Cloudflare, sélectionner
celui de Courant avec `CLOUDFLARE_ACCOUNT_ID`.

Configuration historique de la première prévisualisation sur `seo/domaine-canonique-et-services` (à ignorer après la fusion) :

```sh
npm run connect:sanity -- preview
```

La commande vérifie ou crée un Deploy Hook sur cette branche et un webhook
Sanity pour le dataset `production`. Elle relit la configuration pour vérifier
son enregistrement. Elle ne modifie aucun document et ne déclenche pas de build
de test. Elle peut être relancée après une interruption. Une configuration
incompatible est laissée intacte.

Après fusion, pour activer les mises à jour du site public depuis `main` :

```sh
npm run connect:sanity -- production
```

Cette commande crée ou réutilise le Deploy Hook de `main` et redirige le
webhook Sanity existant. Ne pas supprimer le hook de prévisualisation avant
cette bascule. Après vérification, il peut être retiré dans Cloudflare.

Sanity envoie un POST à la création, mise à jour ou suppression d’une fiche
publiée (entreprise, service, avis, réalisation ou page légale). La projection
envoie un marqueur fixe dans le corps, sans le contenu des fiches. Les
brouillons et versions en attente sont exclus. L’URL du Deploy Hook est
confidentielle. Ne pas la partager ni la mettre dans une variable `PUBLIC_*`.

### Vérifier le branchement

1. À la prochaine publication, ouvrir le journal des tentatives dans
   Sanity Manage → API → Webhooks → Courant - Sanity vers Cloudflare.
2. Vérifier la réponse HTTP 2xx, puis la branche et le déclencheur
   `courant-sanity-preview` ou `courant-sanity-production` dans l’historique
   Cloudflare. Une réponse 2xx ne garantit pas la réussite du build.
3. Vérifier le résultat sur le dernier déploiement de la branche.
   Pour suspendre les builds automatiques, désactiver le webhook dans Sanity.

[Deploy Hooks Workers](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/)
et [webhooks Sanity](https://www.sanity.io/docs/content-lake/webhooks).
