export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqSection {
  title: string;
  items: FaqItem[];
}

export const FAQ_SECTIONS: FaqSection[] = [
  {
    title: 'Compte et sécurité',
    items: [
      {
        question: 'Comment modifier mes informations personnelles ?',
        answer:
          'Dans Paramètres, ouvrez Informations personnelles : vous y modifiez votre photo, votre nom, votre adresse e-mail et vos habitudes.',
      },
      {
        question: 'Comment changer mon mot de passe ?',
        answer:
          'Dans Paramètres, ouvrez Sécurité et confidentialité. Votre mot de passe actuel sera demandé avant de définir le nouveau.',
      },
      {
        question: 'Puis-je supprimer mon compte ?',
        answer:
          'Oui, dans Paramètres, puis Sécurité et confidentialité. Lisez attentivement la confirmation, car cette action est irréversible.',
      },
    ],
  },
  {
    title: 'Factures drive',
    items: [
      {
        question: 'Comment récupérer mes courses Carrefour ?',
        answer:
          'Touchez le bouton + de la navigation, puis Récupérer mes courses Carrefour. Connectez-vous une première fois : InEat cherche ensuite vos nouvelles factures à l’ouverture de l’app. Vous vérifiez les produits avant de les ajouter à votre stock.',
      },
      {
        question: 'InEat connaît-il mon mot de passe Carrefour ?',
        answer:
          'Non. Vous le saisissez sur la page de Carrefour, et InEat ne l’enregistre pas.',
      },
      {
        question: 'Comment arrêter la recherche automatique ?',
        answer:
          'Dans Paramètres, ouvrez Factures drive, puis désactivez Recherche automatique. Vous pourrez toujours chercher vos factures vous-même. Délier mon compte, au même endroit, arrête tout.',
      },
      {
        question: 'Comment supprimer une liste de courses à ranger ?',
        answer:
          'Ouvrez-la depuis Courses à ranger, puis touchez Supprimer la liste. Ses produits ne seront ajoutés ni à votre stock, ni à votre budget.',
      },
    ],
  },
  {
    title: 'Stock',
    items: [
      {
        question: 'Comment ajouter un produit à mon stock ?',
        answer:
          'Touchez le bouton + de la navigation, puis choisissez : récupérer vos courses Carrefour, scanner le code-barres ou rechercher le produit.',
      },
      {
        question: 'Comment modifier un produit ou sa date de péremption ?',
        answer:
          'Ouvrez le produit depuis votre stock, puis touchez Modifier sur l’achat concerné.',
      },
      {
        question: 'Comment fonctionnent les alertes de péremption ?',
        answer:
          'InEat utilise les dates enregistrées dans votre stock pour repérer les produits expirés ou à consommer bientôt. Vos alertes se règlent dans Paramètres, puis Notifications.',
      },
    ],
  },
  {
    title: 'Recettes et formule',
    items: [
      {
        question: 'Comment obtenir des idées de recettes ?',
        answer:
          'Ouvrez Recettes et touchez Trouver des idées : InEat propose des plats qui utilisent d’abord les produits qui expirent bientôt.',
      },
      {
        question: 'Où voir ma formule ?',
        answer:
          'Dans votre profil, la carte Formule et quotas indique votre formule et ce qu’il vous reste : idées de recettes, imports Drive et images de recettes.',
      },
    ],
  },
];
