# Test de récupération automatique des factures Carrefour

Projet jetable, indépendant d'InEat. À l'ouverture, l'app charge « Mes achats »
dans une vue web masquée et récupère les factures qu'elle ne connaît pas encore.
La page Carrefour n'apparaît que s'il faut se connecter ou si un problème survient.

L'app ne lit ni l'identifiant ni le mot de passe, et n'envoie rien aux serveurs
d'InEat. Les PDF restent en mémoire le temps du test. Seul l'identifiant des
factures déjà récupérées est conservé sur le téléphone.

## Lancer

1. Installer Expo Go (SDK 58) sur le téléphone.
2. Dans ce dossier : `npm install`, puis `npx expo start`.
3. Scanner le QR code avec le téléphone, connecté au même Wi-Fi que le Mac.

## Limites

- Cinq factures au plus par ouverture, téléchargées une par une.
- Seules les commandes affichées par défaut (trois derniers mois) sont lues.
- La connexion par Google ne fait pas partie du test : Google refuse en général
  les vues web.
