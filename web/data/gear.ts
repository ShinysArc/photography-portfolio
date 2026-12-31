import type { Localized } from '@/lib/i18n';

export type GearPhoto =
  | { kind: 'immich'; assetId: string } // served via /i/:id
  | { kind: 'url'; src: string }; // served from /public or any URL

export type GearItem = {
  name: string;
  photo: GearPhoto;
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
    ],
  },
];
