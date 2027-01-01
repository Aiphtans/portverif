import { z } from 'zod';
import type { PreferredChannel, SupportedLocale } from '@/types/domain';

export const PREFERRED_CHANNELS: readonly PreferredChannel[] = [
  'email',
  'whatsapp',
  'sms',
] as const;

export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['fr', 'en'] as const;

const PHONE_REGEX = /^\+?[0-9][0-9 .-]{6,28}[0-9]$/;

interface ProfileValidationMessages {
  readonly displayNameRequired: string;
  readonly displayNameMax: string;
  readonly phoneRequired: string;
  readonly phoneMax: string;
  readonly phoneInvalidFormat: string;
  readonly phoneInvalidDigits: string;
  readonly channelInvalid: string;
  readonly localeInvalid: string;
}

const PROFILE_VALIDATION_MESSAGES: Readonly<
  Record<SupportedLocale, ProfileValidationMessages>
> = {
  fr: {
    displayNameRequired: 'Le nom affiché est requis.',
    displayNameMax: 'Le nom affiché ne peut pas dépasser 120 caractères.',
    phoneRequired: 'Le numéro de téléphone est requis.',
    phoneMax: 'Le numéro de téléphone ne peut pas dépasser 30 caractères.',
    phoneInvalidFormat: 'Format de téléphone invalide (ex. +33 6 12 34 56 78).',
    phoneInvalidDigits: 'Le numéro doit comporter entre 8 et 15 chiffres.',
    channelInvalid: 'Veuillez sélectionner un canal de contact valide.',
    localeInvalid: 'Veuillez sélectionner une langue prise en charge.',
  },
  en: {
    displayNameRequired: 'Display name is required.',
    displayNameMax: 'Display name cannot exceed 120 characters.',
    phoneRequired: 'Phone number is required.',
    phoneMax: 'Phone number cannot exceed 30 characters.',
    phoneInvalidFormat: 'Invalid phone format (e.g. +33 6 12 34 56 78).',
    phoneInvalidDigits: 'Phone number must contain between 8 and 15 digits.',
    channelInvalid: 'Please select a valid contact channel.',
    localeInvalid: 'Please select a supported language.',
  },
};

export function createUserProfileUpdateSchema(locale: SupportedLocale = 'fr') {
  const m = PROFILE_VALIDATION_MESSAGES[locale];

  return z.object({
    displayName: z
      .string({ error: m.displayNameRequired })
      .trim()
      .min(1, m.displayNameRequired)
      .max(120, m.displayNameMax),
    phone: z
      .string({ error: m.phoneRequired })
      .trim()
      .min(1, m.phoneRequired)
      .max(30, m.phoneMax)
      .regex(PHONE_REGEX, m.phoneInvalidFormat)
      .refine(
        (value) => {
          const digits = value.replace(/\D/g, '').length;
          return digits >= 8 && digits <= 15;
        },
        { message: m.phoneInvalidDigits },
      ),
    preferredChannel: z.enum(PREFERRED_CHANNELS, {
      error: m.channelInvalid,
    }),
    locale: z.enum(SUPPORTED_LOCALES, {
      error: m.localeInvalid,
    }),
  });
}

export const userProfileUpdateSchema = createUserProfileUpdateSchema('fr');

export type UserProfileUpdateData = z.output<typeof userProfileUpdateSchema>;

/**
 * Construit le sous-ensemble exact autorisé en mise à jour par `firestore.rules`
 * sans jamais inclure `email`, `createdAt` ou un quelconque rôle.
 */
export function buildOwnerProfileUpdatePayload(
  data: UserProfileUpdateData,
): UserProfileUpdateData {
  return {
    displayName: data.displayName.trim(),
    phone: data.phone.trim(),
    preferredChannel: data.preferredChannel,
    locale: data.locale,
  };
}
