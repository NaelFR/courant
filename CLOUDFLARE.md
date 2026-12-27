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

Pour les builds de prévisualisation Cloudflare, configurer également
`PUBLIC_NOINDEX=true` dans leurs paramètres de build : la détection automatique
Vercel/Netlify ne couvre pas Cloudflare.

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
