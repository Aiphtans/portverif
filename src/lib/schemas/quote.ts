import { z } from 'zod';
import { CANONICAL_PORT_SLUGS } from '@/data/ports/types';
import type { SupportedLocale } from '@/types/domain';

export const QUOTE_FREQUENCIES = [
  'mensuel',
  'bimensuel',
  'hebdomadaire',
  'ponctuel_bms',
] as const;

export type QuoteFrequencyValue = (typeof QUOTE_FREQUENCIES)[number];

export const QUOTE_API_ERROR_CODES = [
  'UNSUPPORTED_CONTENT_TYPE',
  'PAYLOAD_TOO_LARGE',
  'INVALID_BODY',
  'RATE_LIMITED',
  'INVALID_JSON',
  'VALIDATION_ERROR',
  'REQUEST_REJECTED',
  'TURNSTILE_UNCONFIGURED',
  'TURNSTILE_FAILED',
  'TURNSTILE_INVALID',
  'TURNSTILE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export type QuoteApiErrorCode = (typeof QUOTE_API_ERROR_CODES)[number];

export const QUOTE_FREQUENCY_LABELS: Readonly<Record<QuoteFrequencyValue, string>> = {
  mensuel: 'Mensuelle (1 visite / mois)',
  bimensuel: 'Bimensuelle Sérénité (2 visites / mois)',
  hebdomadaire: 'Hebdomadaire (1 visite / semaine)',
  ponctuel_bms: 'Ponctuelle / Alerte BMS',
};

const PHONE_REGEX = /^\+?[0-9][0-9 .-]{6,18}[0-9]$/;

interface ValidationMessages {
  readonly fullNameRequired: string;
  readonly fullNameMin: string;
  readonly fullNameMax: string;
  readonly emailRequired: string;
  readonly emailInvalid: string;
  readonly emailMax: string;
  readonly phoneRequired: string;
  readonly phoneMin: string;
  readonly phoneMax: string;
  readonly phoneInvalidFormat: string;
  readonly phoneInvalidDigits: string;
  readonly portInvalid: string;
  readonly lengthRequired: string;
  readonly lengthNotNumber: string;
  readonly lengthNotFinite: string;
  readonly lengthMin: string;
  readonly lengthMax: string;
  readonly frequencyInvalid: string;
  readonly messageMax: string;
  readonly consentRequired: string;
  readonly websiteInvalid: string;
  readonly turnstileRequired: string;
  readonly turnstileMax: string;
}

const VALIDATION_MESSAGES: Readonly<Record<SupportedLocale, ValidationMessages>> = {
  fr: {
    fullNameRequired: 'Le nom complet est requis.',
    fullNameMin: 'Le nom doit contenir au moins 2 caractères.',
    fullNameMax: 'Le nom ne peut pas dépasser 100 caractères.',
    emailRequired: 'L’adresse email est requise.',
    emailInvalid: 'Veuillez saisir une adresse email valide.',
    emailMax: 'L’adresse email ne peut pas dépasser 320 caractères.',
    phoneRequired: 'Le numéro de téléphone est requis.',
    phoneMin: 'Le numéro de téléphone doit contenir au moins 8 caractères.',
    phoneMax: 'Le numéro de téléphone ne peut pas dépasser 20 caractères.',
    phoneInvalidFormat: 'Format de téléphone invalide (ex. +33 6 12 34 56 78).',
    phoneInvalidDigits: 'Le numéro doit comporter entre 8 et 15 chiffres.',
    portInvalid: 'Veuillez sélectionner un port couvert valide.',
    lengthRequired: 'La longueur du navire est requise.',
    lengthNotNumber: 'La longueur du navire doit être un nombre.',
    lengthNotFinite: 'La longueur du navire doit être un nombre fini.',
    lengthMin: 'La longueur minimale prise en charge est de 4 mètres.',
    lengthMax: 'La longueur maximale prise en charge est de 60 mètres.',
    frequencyInvalid: 'Veuillez choisir une fréquence de visite valide.',
    messageMax: 'Le message ne peut pas dépasser 1 000 caractères.',
    consentRequired: 'Votre consentement au traitement des données est obligatoire.',
    websiteInvalid: 'Requête invalide.',
    turnstileRequired: 'La vérification anti-spam Turnstile est requise.',
    turnstileMax: 'Le jeton de sécurité Turnstile est trop long.',
  },
  en: {
    fullNameRequired: 'Full name is required.',
    fullNameMin: 'Name must be at least 2 characters.',
    fullNameMax: 'Name cannot exceed 100 characters.',
    emailRequired: 'Email address is required.',
    emailInvalid: 'Please enter a valid email address.',
    emailMax: 'Email address cannot exceed 320 characters.',
    phoneRequired: 'Phone number is required.',
    phoneMin: 'Phone number must be at least 8 characters.',
    phoneMax: 'Phone number cannot exceed 20 characters.',
    phoneInvalidFormat: 'Invalid phone format (e.g. +33 6 12 34 56 78).',
    phoneInvalidDigits: 'Phone number must contain between 8 and 15 digits.',
    portInvalid: 'Please select a valid covered marina.',
    lengthRequired: 'Vessel length is required.',
    lengthNotNumber: 'Vessel length must be a number.',
    lengthNotFinite: 'Vessel length must be a finite number.',
    lengthMin: 'Minimum supported vessel length is 4 meters.',
    lengthMax: 'Maximum supported vessel length is 60 meters.',
    frequencyInvalid: 'Please select a valid visit frequency.',
    messageMax: 'Message cannot exceed 1,000 characters.',
    consentRequired: 'Your consent to data processing is required.',
    websiteInvalid: 'Invalid request.',
    turnstileRequired: 'Cloudflare Turnstile verification is required.',
    turnstileMax: 'Turnstile security token is too long.',
  },
};

export function createQuoteSchemas(locale: SupportedLocale = 'fr') {
  const m = VALIDATION_MESSAGES[locale];

  const localizedQuoteSchema = z.object({
    fullName: z
      .string({ error: m.fullNameRequired })
      .trim()
      .min(2, m.fullNameMin)
      .max(100, m.fullNameMax),
    email: z
      .string({ error: m.emailRequired })
      .trim()
      .toLowerCase()
      .max(320, m.emailMax)
      .email(m.emailInvalid),
    phone: z
      .string({ error: m.phoneRequired })
      .trim()
      .min(8, m.phoneMin)
      .max(20, m.phoneMax)
      .regex(PHONE_REGEX, m.phoneInvalidFormat)
      .refine(
        (value) => {
          const digits = value.replace(/\D/g, '').length;
          return digits >= 8 && digits <= 15;
        },
        { message: m.phoneInvalidDigits },
      ),
    portId: z.enum(CANONICAL_PORT_SLUGS, {
      error: m.portInvalid,
    }),
    boatLengthMeters: z
      .union(
        [
          z.number({ error: m.lengthNotNumber }),
          z.string().trim().min(1, m.lengthRequired),
        ],
        { error: m.lengthNotNumber },
      )
      .transform((value) => (typeof value === 'number' ? value : Number(value)))
      .pipe(
        z
          .number({ error: m.lengthNotNumber })
          .finite(m.lengthNotFinite)
          .min(4, m.lengthMin)
          .max(60, m.lengthMax),
      ),
    desiredFrequency: z.enum(QUOTE_FREQUENCIES, {
      error: m.frequencyInvalid,
    }),
    locale: z.enum(['fr', 'en']).default('fr'),
    message: z
      .string()
      .trim()
      .max(1000, m.messageMax)
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined)),
    consentRgpd: z.literal(true, {
      error: m.consentRequired,
    }),
    website: z.string().trim().max(0, m.websiteInvalid).optional(),
  });

  const localizedQuoteServerSchema = localizedQuoteSchema.extend({
    turnstileToken: z
      .string({ error: m.turnstileRequired })
      .trim()
      .min(1, m.turnstileRequired)
      .max(2048, m.turnstileMax),
  });

  return {
    quoteSchema: localizedQuoteSchema,
    quoteServerSchema: localizedQuoteServerSchema,
  };
}

export const { quoteSchema, quoteServerSchema } = createQuoteSchemas('fr');

export type QuoteFormInput = z.input<typeof quoteSchema>;
export type QuoteFormData = z.output<typeof quoteSchema>;
export type QuoteServerData = z.output<typeof quoteServerSchema>;
