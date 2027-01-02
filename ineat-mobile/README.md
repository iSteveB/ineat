# InEat mobile

App iOS et Android d'InEat, en React Native avec Expo (SDK 58), Expo Router et
Uniwind (Tailwind CSS 4).

L'app est indépendante de `ineat-frontend` : aucun import, aucun paquet partagé.
Un code utile aux deux est copié, puis évolue séparément. Elle ne dépend que de
l'API du backend.

## Lancer en local

1. Démarrer le backend en HTTP, car un téléphone refuse le certificat local :

   ```bash
   cd ineat-backend
   pnpm install
   DEV_HTTPS=false pnpm dev
   ```

2. Démarrer l'app, puis scanner le QR code avec Expo Go :

   ```bash
   cd ineat-mobile
   pnpm install
   pnpm start
   ```

Le téléphone et l'ordinateur doivent être sur le même réseau. L'app contacte
l'ordinateur sur le port 3000. Pour viser un autre backend, copier `.env.example`
vers `.env.local` et renseigner `EXPO_PUBLIC_API_URL`.

## Vendre Premium

L'app vend l'abonnement par l'App Store et Google Play, à travers
[RevenueCat](https://www.revenuecat.com/docs). Le backend relit chaque achat chez
RevenueCat et décide seul de l'accès Premium.

Dans RevenueCat :

- un droit (_entitlement_) nommé `premium` ;
- deux produits, `premium_monthly` et `premium_yearly`, reliés à ce droit. Le
  backend reconnaît la durée à `monthly` ou `yearly` dans l'identifiant ;
- une offre (_offering_) par défaut avec ces produits en _Monthly_ et _Annual_.

Essayer un achat simulé dans Expo Go, sans compte Apple ni Google :

1. copier la clé du Test Store (`test_...`) dans `.env.local`, sous
   `EXPO_PUBLIC_REVENUECAT_TEST_KEY` ;
2. mettre une clé secrète (`sk_...`) dans le `.env` du backend, sous
   `REVENUECAT_SECRET_KEY` ;
3. relancer le backend et Expo.

Un vrai paiement demande une version de développement de l'app et les clés de
chaque store. Sur Android, l'activité doit alors passer en `singleTop` : Expo
met `singleTask`, qui peut annuler un achat validé dans l'app de la banque.

En ligne, RevenueCat prévient le backend sur `POST /billing/store/webhook`, avec
l'en-tête `Authorization` choisi dans `REVENUECAT_WEBHOOK_AUTH`.

## Vérifier

```bash
pnpm typecheck
```

Lancer `pnpm start` une première fois : Expo génère alors `expo-env.d.ts`.
