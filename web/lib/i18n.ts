export const LANGS = ['en', 'fr'] as const;
export type Lang = (typeof LANGS)[number];
export type Localized = Record<Lang, string>;

/** Remembers the language picked with the switch in the header. */
export const LANG_COOKIE = 'lang';

const en = {
  site: {
    title: 'Stéphane Gelibert — Photo Portfolio',
    description: 'Stéphane Gelibert’s photo portfolio',
    tagline: 'Selected work and gear I love.',
    preview: 'Gallery preview',
    rights: 'All rights reserved.',
  },
  nav: {
    label: 'Main',
    gallery: 'Gallery',
    about: 'About',
    gear: 'Gear',
    contact: 'Contact',
    theme: 'Toggle theme',
  },
  gallery: {
    title: 'Photo gallery',
    failed: 'The photos couldn’t be loaded.',
    retry: 'Try again',
    empty: 'No photos here yet.',
    filter: 'Filter by tag',
    all: 'All',
    photo: 'Photo',
    photoOf: (tags: string) => `Photo: ${tags}`,
  },
  viewer: {
    label: 'Photo viewer',
    position: (n: number, total: number) => `${n} of ${total}`,
    previous: 'Previous photo',
    next: 'Next photo',
    details: 'Photo details',
    close: 'Close',
  },
  exif: {
    focal: 'Focal length',
    aperture: 'Aperture',
    shutter: 'Shutter',
    iso: 'ISO',
    camera: 'Camera',
    taken: 'Taken',
    lens: 'Lens',
    tags: 'Tags',
    none: 'No details recorded for this photo.',
  },
  contact: {
    intro: 'Send me a note and I’ll get back to you as soon as I can.',
    name: 'Name',
    email: 'Email',
    subject: 'Subject (optional)',
    message: 'Message',
    send: 'Send',
    sending: 'Sending…',
    sent: 'Message sent. Thank you!',
    failed: 'Your message wasn’t sent. Your text is still here, so please try again.',
  },
  notFound: {
    title: 'Page not found',
    before: 'This page doesn’t exist or has moved. If a link on the site brought you here, please ',
    link: 'let me know',
    back: 'Back to the gallery',
  },
};

const fr: typeof en = {
  site: {
    title: 'Stéphane Gelibert — Portfolio photo',
    description: 'Le portfolio photo de Stéphane Gelibert',
    tagline: 'Une sélection de mes photos et le matériel que j’aime.',
    preview: 'Aperçu de la galerie',
    rights: 'Tous droits réservés.',
  },
  nav: {
    label: 'Principale',
    gallery: 'Galerie',
    about: 'À propos',
    gear: 'Matériel',
    contact: 'Contact',
    theme: 'Changer de thème',
  },
  gallery: {
    title: 'Galerie photo',
    failed: 'Les photos n’ont pas pu être chargées.',
    retry: 'Réessayer',
    empty: 'Pas encore de photos ici.',
    filter: 'Filtrer par thème',
    all: 'Toutes',
    photo: 'Photo',
    photoOf: (tags) => `Photo\u00a0: ${tags}`,
  },
  viewer: {
    label: 'Visionneuse',
    position: (n, total) => `${n} sur ${total}`,
    previous: 'Photo précédente',
    next: 'Photo suivante',
    details: 'Détails de la photo',
    close: 'Fermer',
  },
  exif: {
    focal: 'Focale',
    aperture: 'Ouverture',
    shutter: 'Vitesse',
    iso: 'ISO',
    camera: 'Appareil',
    taken: 'Prise le',
    lens: 'Objectif',
    tags: 'Thèmes',
    none: 'Aucun détail enregistré pour cette photo.',
  },
  contact: {
    intro: 'Écrivez-moi, je vous répondrai dès que possible.',
    name: 'Nom',
    email: 'E-mail',
    subject: 'Objet (facultatif)',
    message: 'Message',
    send: 'Envoyer',
    sending: 'Envoi…',
    sent: 'Message envoyé. Merci\u00a0!',
    failed: 'Votre message n’a pas été envoyé. Votre texte est toujours là, vous pouvez réessayer.',
  },
  notFound: {
    title: 'Page introuvable',
    before:
      'Cette page n’existe pas ou a été déplacée. Si un lien du site vous a amené ici, merci de ',
    link: 'me le signaler',
    back: 'Retour à la galerie',
  },
};

export const dictionaries = { en, fr };

/** French names for the tags set in Immich. A tag missing here is shown as it is written there. */
const TAGS_FR: Record<string, string> = {
  animal: 'Animal',
  animals: 'Animaux',
  architecture: 'Architecture',
  astro: 'Astro',
  beach: 'Plage',
  'black & white': 'Noir et blanc',
  'black and white': 'Noir et blanc',
  car: 'Voiture',
  city: 'Ville',
  concert: 'Concert',
  event: 'Événement',
  events: 'Événements',
  flower: 'Fleur',
  flowers: 'Fleurs',
  food: 'Cuisine',
  landscape: 'Paysage',
  mountain: 'Montagne',
  nature: 'Nature',
  night: 'Nuit',
  party: 'Soirée',
  people: 'Personnes',
  portrait: 'Portrait',
  sea: 'Mer',
  sport: 'Sport',
  sports: 'Sport',
  street: 'Rue',
  sunset: 'Coucher de soleil',
  travel: 'Voyage',
  wildlife: 'Faune',
};

export const translateTag = (tag: string, lang: Lang) =>
  (lang === 'fr' && TAGS_FR[tag.trim().toLowerCase()]) || tag;

/** The page without its language: "/fr/about" and "/about" both give "/about". */
export const barePath = (pathname: string) => pathname.replace(/^\/(en|fr)(?=\/|$)/, '') || '/';

/** The page's address in a language: English has no prefix, French lives under /fr. */
export function localePath(lang: Lang, path: string): string {
  if (lang === 'en') return path;
  return path === '/' ? '/fr' : `/fr${path}`;
}

/** Tells search engines where each version of a page lives. */
export const alternates = (lang: Lang, path: string) => ({
  canonical: localePath(lang, path),
  languages: { en: path, fr: localePath('fr', path), 'x-default': path },
});
