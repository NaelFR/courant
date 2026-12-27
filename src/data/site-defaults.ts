import type { Service, SiteSettings } from "./site-types";

export const defaultSettings: SiteSettings = {
  heroPhoto: null,
  phone: "06 14 81 27 13",
  email: "courant.btp@gmail.com",
  street: "24 rue du Chevalier de la Barre",
  postalCode: "59184",
  city: "Sainghin-en-Weppes",
  specialties: ["Électricité", "Dépannage", "Aménagement d’intérieur"],
  siret: "999 368 145 00010",
  siteYear: null,
};

export const defaultServices: Service[] = [
  {
    icon: "plug",
    name: "Installation électrique",
    description:
      "Création, extension et modification de vos installations électriques, dans le neuf comme dans l'ancien.",
    exemples: [
      "Installation électrique de maisons et d'appartements",
      "Installation électrique de locaux professionnels",
      "Création de circuits électriques",
      "Ajout et déplacement de prises et d'interrupteurs",
      "Alimentation des équipements électroménagers",
      "Création d'alimentations extérieures",
      "Installation monophasée et triphasée",
    ],
  },
  {
    icon: "house-setup",
    name: "Rénovation électrique",
    description:
      "Modernisation partielle ou complète de votre installation électrique pour améliorer votre sécurité et votre confort.",
    exemples: [
      "Rénovation électrique complète ou partielle",
      "Remplacement des anciens câblages",
      "Mise en sécurité des installations",
      "Mise en conformité électrique selon la nature des travaux",
      "Création de nouvelles alimentations",
      "Installation encastrée ou apparente",
      "Rénovation et division de logements",
    ],
  },
  {
    icon: "flash",
    name: "Dépannage électrique",
    description:
      "Recherche et identification des pannes électriques afin de rétablir le bon fonctionnement de votre installation.",
    exemples: [
      "Recherche de panne électrique",
      "Coupures de courant répétitives",
      "Disjoncteurs et différentiels qui déclenchent",
      "Recherche de défauts d'isolement",
      "Prises et interrupteurs défectueux",
      "Problèmes d'éclairage",
      "Remplacement d'équipements électriques défectueux",
    ],
  },
  {
    icon: "electric-panel",
    name: "Tableau électrique",
    description:
      "Installation, remplacement et modernisation de votre tableau électrique pour assurer la protection des personnes et des équipements.",
    exemples: [
      "Création de tableaux électriques",
      "Remplacement de tableaux vétustes",
      "Ajout de disjoncteurs",
      "Installation de protections différentielles",
      "Installation de parafoudres",
      "Extension de tableaux électriques",
      "Équilibrage des phases en triphasé",
      "Repérage des circuits électriques",
    ],
  },
  {
    icon: "light",
    name: "Éclairage intérieur et extérieur",
    description:
      "Création de solutions d'éclairage fonctionnelles, esthétiques et adaptées à chaque espace.",
    exemples: [
      "Installation de spots encastrés",
      "Pose de luminaires et suspensions",
      "Installation de rubans LED",
      "Éclairage de cuisine et de salle de bains",
      "Éclairage de jardin, terrasse et façade",
      "Détecteurs de mouvement et de présence",
      "Variateurs d'intensité lumineuse",
      "Éclairage d'ateliers, de bureaux et de hangars",
    ],
  },
  {
    icon: "business",
    name: "Électricité pour les professionnels",
    description:
      "Accompagnement des commerçants, artisans, entreprises et propriétaires de locaux professionnels dans leurs projets électriques.",
    exemples: [
      "Installation électrique de bureaux",
      "Installation électrique de commerces",
      "Équipement électrique de garages automobiles",
      "Installation électrique d'ateliers et de hangars",
      "Création d'alimentations triphasées 400 V",
      "Alimentation de machines et d'équipements professionnels",
      "Éclairage de grandes surfaces",
      "Création et modification de tableaux électriques professionnels",
    ],
  },
  {
    icon: "flash",
    name: "Chauffage électrique",
    description:
      "Installation et remplacement de vos équipements de chauffage électrique pour améliorer votre confort thermique.",
    exemples: [
      "Installation de radiateurs électriques",
      "Remplacement de convecteurs",
      "Installation de radiateurs à inertie",
      "Installation de sèche-serviettes",
      "Programmation et pilotage du chauffage",
      "Création d'alimentations dédiées",
    ],
  },
  {
    icon: "house-setup",
    name: "Ventilation et VMC",
    description:
      "Amélioration de la qualité de l'air intérieur et réduction des problèmes d'humidité grâce à une ventilation adaptée.",
    exemples: [
      "Installation de VMC simple flux",
      "Remplacement de systèmes de ventilation",
      "Installation de VMC hygroréglables",
      "Installation d'extracteurs d'air",
      "Ventilation de salles de bains et de WC",
      "Installation de ventilateurs de plafond",
      "Recherche de dysfonctionnements",
    ],
  },
  {
    icon: "plug",
    name: "Électricité extérieure et dépendances",
    description:
      "Création d'installations électriques adaptées aux espaces extérieurs et aux bâtiments annexes.",
    exemples: [
      "Alimentation électrique de garages",
      "Alimentation d'abris de jardin et de dépendances",
      "Installation de tableaux électriques divisionnaires",
      "Installation de prises étanches",
      "Alimentation de portails motorisés",
      "Alimentation des équipements de piscine",
      "Éclairage extérieur",
    ],
  },
  {
    icon: "plug",
    name: "Recharge de véhicules électriques",
    description:
      "Installation de solutions de recharge sur prise renforcée pour votre véhicule électrique ou hybride rechargeable.",
    exemples: [
      "Installation de prises renforcées",
      "Création de circuits électriques dédiés",
      "Installation des protections électriques adaptées",
      "Étude de la capacité de votre installation existante",
    ],
  },
  {
    icon: "house-setup",
    name: "Domotique et équipements connectés",
    description:
      "Modernisation de votre logement pour améliorer votre confort et simplifier la gestion de vos équipements électriques.",
    exemples: [
      "Installation d'interrupteurs connectés",
      "Pilotage de l'éclairage",
      "Commande et centralisation des volets roulants",
      "Installation de micromodules",
      "Programmation des équipements",
      "Pilotage du chauffage à distance",
      "Installation de sonnettes et visiophones",
    ],
  },
  {
    icon: "electric-panel",
    name: "Réseau informatique et communication",
    description:
      "Installation de réseaux de communication pour bénéficier d'une connexion fiable dans votre logement ou votre espace professionnel.",
    exemples: [
      "Création de réseaux RJ45",
      "Installation de prises Ethernet",
      "Installation de coffrets de communication",
      "Installation de points d'accès Wi-Fi",
      "Extension du réseau vers les dépendances",
      "Câblage informatique de bureaux",
    ],
  },
  {
    icon: "shield",
    name: "Petite plomberie et entretien sanitaire",
    description:
      "Intervention pour vos petits travaux de plomberie, le dépannage de vos équipements sanitaires et l'entretien de vos installations.",
    exemples: [
      "Débouchage de canalisations",
      "Débouchage d'éviers, lavabos, douches et WC",
      "Installation et remplacement de chauffe-eau électriques",
      "Dépannage de chauffe-eau",
      "Remplacement de résistances et de thermostats",
      "Remplacement de groupes de sécurité",
      "Remplacement de robinets et mitigeurs",
      "Remplacement de siphons et de bondes",
      "Réparation de petites fuites d'eau",
      "Remplacement de mécanismes de chasse d'eau",
      "Raccordement de lave-linge et lave-vaisselle",
      "Modification de petites arrivées d'eau et évacuations",
    ],
  },
];
