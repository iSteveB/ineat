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

## Vérifier

```bash
pnpm typecheck
```

Lancer `pnpm start` une première fois : Expo génère alors `expo-env.d.ts`.
