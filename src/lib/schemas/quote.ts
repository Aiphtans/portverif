import { z } from 'zod';
import { CANONICAL_PORT_SLUGS } from '@/data/ports/types';

export const QUOTE_FREQUENCIES = [
  'mensuel',
  'bimensuel',
  'hebdomadaire',
  'ponctuel_bms',
] as const;

export type QuoteFrequencyValue = (typeof QUOTE_FREQUENCIES)[number];

export const QUOTE_FREQUENCY_LABELS: Readonly<Record<QuoteFrequencyValue, string>> = {
  mensuel: 'Mensuelle (1 visite / mois)',
  bimensuel: 'Bimensuelle Sérénité (2 visites / mois)',
  hebdomadaire: 'Hebdomadaire (1 visite / semaine)',
  ponctuel_bms: 'Ponctuelle / Alerte BMS',
};

const PHONE_REGEX = /^\+?[0-9][0-9 .-]{6,18}[0-9]$/;

export const quoteSchema = z.object({
  fullName: z
    .string({ error: 'Le nom complet est requis.' })
    .trim()
    .min(2, 'Le nom doit contenir au moins 2 caractères.')
    .max(100, 'Le nom ne peut pas dépasser 100 caractères.'),
  email: z
    .string({ error: 'L’adresse email est requise.' })
    .trim()
    .toLowerCase()
    .email('Veuillez saisir une adresse email valide.'),
  phone: z
    .string({ error: 'Le numéro de téléphone est requis.' })
    .trim()
    .min(8, 'Le numéro de téléphone doit contenir au moins 8 caractères.')
    .max(20, 'Le numéro de téléphone ne peut pas dépasser 20 caractères.')
    .regex(PHONE_REGEX, 'Format de téléphone invalide (ex. +33 6 12 34 56 78).')
    .refine(
      (value) => {
        const digits = value.replace(/\D/g, '').length;
        return digits >= 8 && digits <= 15;
      },
      { message: 'Le numéro doit comporter entre 8 et 15 chiffres.' },
    ),
  portId: z.enum(CANONICAL_PORT_SLUGS, {
    error: 'Veuillez sélectionner un port couvert valide.',
  }),
  boatLengthMeters: z
    .union(
      [
        z.number({ error: 'La longueur du navire doit être un nombre.' }),
        z.string().trim().min(1, 'La longueur du navire est requise.'),
      ],
      { error: 'La longueur du navire doit être un nombre.' },
    )
    .transform((value) => (typeof value === 'number' ? value : Number(value)))
    .pipe(
      z
        .number({ error: 'La longueur du navire doit être un nombre.' })
        .finite('La longueur du navire doit être un nombre fini.')
        .min(4, 'La longueur minimale prise en charge est de 4 mètres.')
        .max(60, 'La longueur maximale prise en charge est de 60 mètres.'),
    ),
  desiredFrequency: z.enum(QUOTE_FREQUENCIES, {
    error: 'Veuillez choisir une fréquence de visite valide.',
  }),
  locale: z.enum(['fr', 'en']).default('fr'),
  message: z
    .string()
    .trim()
    .max(1000, 'Le message ne peut pas dépasser 1 000 caractères.')
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  consentRgpd: z.literal(true, {
    error: 'Votre consentement au traitement des données est obligatoire.',
  }),
  website: z
    .string()
    .trim()
    .max(0, 'Requête invalide.')
    .optional(),
});

export const quoteServerSchema = quoteSchema.extend({
  turnstileToken: z
    .string({ error: 'La vérification anti-spam Turnstile est requise.' })
    .trim()
    .min(1, 'La vérification anti-spam Turnstile est requise.'),
});

export type QuoteFormInput = z.input<typeof quoteSchema>;
export type QuoteFormData = z.output<typeof quoteSchema>;
export type QuoteServerData = z.output<typeof quoteServerSchema>;
