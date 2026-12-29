# Test de connexion Carrefour dans une vue web

Projet jetable, indépendant d'InEat. Il vérifie si Carrefour accepte une
connexion depuis une page intégrée à une app mobile (étape 1).

L'app ne lit ni l'identifiant, ni le mot de passe, ni le contenu des pages. Elle
n'affiche que le nom du site et les erreurs de chargement, et n'envoie rien aux
serveurs d'InEat.

## Lancer

1. Installer Expo Go (SDK 58) sur le téléphone.
2. Dans ce dossier : `npm install`, puis `npx expo start`.
3. Scanner le QR code avec le téléphone, connecté au même Wi-Fi que le Mac.

## Vérifier

1. Se connecter avec l'e-mail et le mot de passe. Google refuse en général la
   connexion depuis une vue web, donc ce bouton ne fait pas partie du test.
2. Réussite : l'en-tête affiche « Page « Mes achats » atteinte » et vos achats
   sont visibles.
3. Échec : le contrôle Cloudflare affiche « Échec de la vérification ».
4. Le lendemain, rouvrir l'app et regarder si la session est conservée.
