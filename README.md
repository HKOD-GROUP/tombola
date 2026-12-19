# ESPER — front

Boutique de vêtements ESPER (homme, femme, enfant). Angular 18 SSR (socle HKOD).
Backend : module `esperAPI` de hkod-api (`/api/v1/esper`). Contrat : `../feat-esper-v1-contract.md`.

> Le dossier et le dépôt s'appellent encore `tombola` (non renommés) ; le projet Angular, l'image et les releases s'appellent `esper`.

## Développement

```bash
npm install
npm start                      # http://localhost:4208 (API : environment.ts)
npx ng build                   # production -> https://api.hkodgroup.com
npx ng build --configuration=dev   # dev -> https://dev-api.hkodgroup.com
npm run serve:ssr:esper        # serveur SSR (port 4000, ou PORT=...)
```

En local, hkod-api tourne avec le profil `local` : `https://localhost:8082` (certificat auto-signé à accepter une fois dans le navigateur).

## Organisation

- `src/app/core/models/esper.models.ts` : types du contrat (public et admin).
- `src/app/core/services/` : `ShopService`, `CatalogService`, `ContentService`, `ContactService` (+ `SsrTransferService` pour le transfer state).
- `src/app/shared/` : en-tête, tiroir de navigation, pied de page, `brand-mark`, `visual` (bloc visuel provisoire), `markdown`.
- `src/app/features/` : `home`, `story` (Notre histoire), `contact`, `content` (pages Markdown), `not-found`, `admin`.
- `src/app/features/contest/` : **jeu-concours (phase 2), hors routes actives**. Ancien site Tombola conservé tel quel ; seule la page d'attente `/jeu-concours` est branchée, et uniquement si `contestEnabled`.
- Design system : `tailwind.config.js` + `src/styles.scss` (vert émeraude `#025532`, blanc, noir `#171717`, police Jost auto-hébergée dans `public/fonts`).

Tant que l'API ne répond pas, les pages s'affichent avec leurs contenus par défaut et des blocs visuels provisoires.

## Déploiement

- Image `ghcr.io/hermann93360/esper` (Dockerfile multi-stage, `--build-arg NG_CONFIG=dev|production`).
- Helm `.helm-chart/angular-app` : `values.yaml` (prod, `espercircle.com` + `www.espercircle.com`), `values-dev.yaml` (`dev.espercircle.com`).
- Workflows : `publish-image.yaml` (push `main` → release `esper`), `publish-image-dev.yaml` (push `dev` → release `esper-dev`), `publish-image-manually.yaml`. Secrets : `TOKEN`, `KUBECONFIG`.

## Apple Pay

`public/.well-known/apple-developer-merchantid-domain-association` est un fichier **vide** (placeholder).
À remplacer par le fichier téléchargé depuis le Dashboard du prestataire de paiement
(Settings › Payment method domains), puis enregistrer les domaines `espercircle.com`, `www.espercircle.com` et `dev.espercircle.com`.
Le serveur SSR le sert tel quel en `text/plain`.

## Paiement

Paiement intégré (Payment Element + Express Checkout Element, `@stripe/stripe-js` chargé à la demande dans le navigateur uniquement).
Aucune redirection ni mention du prestataire dans l'interface ; la clé publique est fournie par l'API (`publishableKey`).
