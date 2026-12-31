import type { Localized } from '@/lib/i18n';

export type GearPhoto =
  | { kind: 'immich'; assetId: string } // served via /i/:id
  | { kind: 'url'; src: string }; // served from /public or any URL

export type GearItem = {
  name: string;
  photo?: GearPhoto; // without one, the text takes the whole card
  about?: Localized;
  gallery?: GearPhoto[];
  note?: Localized;
};

export type GearGroup = {
  group: Localized;
  items: GearItem[];
};

export const gear: GearGroup[] = [
  {
    group: { en: 'Camera', fr: 'Appareil photo' },
    items: [
      {
        name: 'Canon R6 Mark II',
        photo: { kind: 'url', src: '/gear/canon_r6m2.jpg' },
        about: {
          en: 'I really like that camera for its great low-light performance, fast and accurate autofocus, and solid image quality in a compact full-frame body.',
          fr: 'J’aime beaucoup ce boîtier pour ses excellentes performances en basse lumière, son autofocus rapide et précis et sa très bonne qualité d’image, le tout dans un plein format compact.',
        },
        note: {
          en: 'My camera, perfect for my usage.',
          fr: 'Mon appareil, parfait pour ce que j’en fais.',
        },
      },
    ],
  },
  {
    group: { en: 'Lenses', fr: 'Objectifs' },
    items: [
      {
        name: 'Tamron 35mm f/1.4',
        photo: { kind: 'url', src: '/gear/tamron_35mm.jpg' },
        about: {
          en: 'I use the Tamron 35mm f/1.4 for its sharpness, fast aperture, and smooth, creamy bokeh that makes subjects stand out.',
          fr: 'J’utilise le Tamron 35mm f/1.4 pour son piqué, sa grande ouverture et son bokeh doux et crémeux qui fait ressortir les sujets.',
        },
        note: { en: 'Main prime lens', fr: 'Ma focale fixe principale' },
      },
      {
        name: 'Tamron 24-70mm f/2.8 G2',
        photo: { kind: 'url', src: '/gear/tamron_24_70mm.jpg' },
        about: {
          en: 'This is the lens I take when I don’t know what I’ll come across. When I travel, I can shoot a street I’ve never walked down, then turn around and take a portrait of a friend, without stopping to change lenses. I love it at events too, because I can go from the whole room to a single face before the moment is gone.',
          fr: 'C’est l’objectif que je prends quand je ne sais pas sur quoi je vais tomber. En voyage, je peux photographier une rue que je découvre, puis me retourner et faire le portrait d’un ami, sans m’arrêter pour changer d’objectif. Je l’adore aussi en soirée, parce que je passe de toute la salle à un seul visage avant que l’instant ne disparaisse.',
        },
        note: { en: 'Versatile zoom', fr: 'Mon zoom polyvalent' },
      },
    ],
  },
  {
    group: { en: 'Lighting', fr: 'Éclairage' },
    items: [
      {
        name: 'Godox iT30 Pro',
        photo: { kind: 'url', src: '/gear/godox_it30_pro_c.jpg' },
        about: {
          en: 'I’ve spent countless nights shooting parties, and a big flash is the first thing I’d leave at home. This one lives in my pocket, so it’s always there when the lights go down. I love how direct flash freezes people mid-laugh, and it’s small enough that my friends forget about it and stay themselves.',
          fr: 'J’ai passé d’innombrables nuits à photographier des soirées, et un gros flash est la première chose que je laisserais à la maison. Celui-ci reste dans ma poche, alors il est toujours là quand les lumières baissent. J’adore la façon dont le flash direct fige les gens en plein éclat de rire, et il est si petit que mes amis l’oublient et restent naturels.',
        },
        note: { en: 'Pocket flash', fr: 'Mon flash de poche' },
      },
    ],
  },
  {
    group: { en: 'Tripod', fr: 'Trépied' },
    items: [
      {
        name: 'Falcam TreeRoot',
        photo: { kind: 'url', src: '/gear/falcam_treeroot.jpg' },
        about: {
          en: 'For a long time I thought of a tripod as the thing I’d regret carrying. This one folds down small enough to come on trips with me, so I actually use it. I love setting it up after dark, when a city goes quiet, and taking my time over a single photo. It also means I can finally be in the picture with my friends.',
          fr: 'Pendant longtemps, un trépied était pour moi le truc que je regrettais d’avoir emporté. Celui-ci se replie assez pour me suivre en voyage, alors je m’en sers vraiment. J’adore l’installer à la nuit tombée, quand une ville se calme, et prendre mon temps pour une seule photo. Et je peux enfin être sur la photo avec mes amis.',
        },
        note: { en: 'Travel tripod', fr: 'Mon trépied de voyage' },
      },
    ],
  },
];
