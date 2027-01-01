'use client';

import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { ClientSessionExpiredView } from '@/components/client/ClientSessionExpiredView';
import { Link, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getFirebaseDb, isFirebaseClientConfigured } from '@/lib/firebase/client';
import { parseUserProfileDocument } from '@/lib/inspections/owner-report';
import {
  buildOwnerProfileUpdatePayload,
  createUserProfileUpdateSchema,
  PREFERRED_CHANNELS,
  SUPPORTED_LOCALES,
} from '@/lib/schemas/user-profile';
import { COLLECTIONS, type PreferredChannel, type SupportedLocale } from '@/types/domain';

interface OwnerProfileClientProps {
  readonly ownerUid: string;
  readonly ownerEmail: string | null;
}

type FieldErrors = Partial<
  Record<'displayName' | 'phone' | 'preferredChannel' | 'locale', string>
>;

export function OwnerProfileClient({
  ownerUid,
  ownerEmail,
}: OwnerProfileClientProps) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const t = useTranslations('dashboard.profile');
  const tOverview = useTranslations('dashboard.overview');
  const tChannels = useTranslations('dashboard.channels');
  const tLocales = useTranslations('dashboard.locales');

  const { user, loading: authLoading, isConfigured } = useAuth();
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [loadState, setLoadState] = useState<{
    readonly key: string | null;
    readonly docExists: boolean;
    readonly email: string;
    readonly error: boolean;
  }>({
    key: null,
    docExists: false,
    email: ownerEmail ?? '',
    error: false,
  });

  const [displayName, setDisplayName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [preferredChannel, setPreferredChannel] =
    useState<PreferredChannel>('email');
  const [preferredLocale, setPreferredLocale] =
    useState<SupportedLocale>(locale);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const configured = isConfigured && isFirebaseClientConfigured();
  const canQueryFirebase =
    configured && !authLoading && user !== null && user.uid === ownerUid;
  const requestKey = `${ownerUid}:${reloadNonce}`;
  const loading = authLoading || (canQueryFirebase && loadState.key !== requestKey);

  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    let cancelled = false;
    const db = getFirebaseDb();

    const loadProfile = async () => {
      try {
        const snap = await getDoc(doc(db, COLLECTIONS.users, ownerUid));
        if (cancelled) {
          return;
        }

        const fallbackEmail = user.email ?? ownerEmail ?? '';
        const parsed = parseUserProfileDocument(snap.exists() ? snap.data() : {}, {
          email: fallbackEmail,
          locale,
        });

        setDisplayName(parsed.displayName || user.displayName || '');
        setPhone(parsed.phone);
        setPreferredChannel(parsed.preferredChannel);
        setPreferredLocale(parsed.locale);
        setLoadState({
          key: requestKey,
          docExists: snap.exists(),
          email: parsed.email,
          error: false,
        });
      } catch {
        if (!cancelled) {
          setLoadState({
            key: requestKey,
            docExists: false,
            email: user.email ?? ownerEmail ?? '',
            error: true,
          });
        }
      }
    };

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [canQueryFirebase, locale, ownerEmail, ownerUid, requestKey, user]);

  if (!configured) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-amber-400 bg-amber-50 p-6 text-sm font-medium text-amber-950"
      >
        {tOverview('unconfigured')}
      </div>
    );
  }

  if (!authLoading && (!user || user.uid !== ownerUid)) {
    return <ClientSessionExpiredView />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canQueryFirebase || saving) {
      return;
    }

    setSaveMessage(null);
    setSaveError(null);
    setFieldErrors({});

    const schema = createUserProfileUpdateSchema(locale);
    const parsed = schema.safeParse({
      displayName,
      phone,
      preferredChannel,
      locale: preferredLocale,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          key === 'displayName' ||
          key === 'phone' ||
          key === 'preferredChannel' ||
          key === 'locale'
        ) {
          if (!nextErrors[key]) {
            nextErrors[key] = issue.message;
          }
        }
      }
      setFieldErrors(nextErrors);
      setSaveError(t('feedback.fixErrors'));
      return;
    }

    setSaving(true);
    try {
      const db = getFirebaseDb();
      const userRef = doc(db, COLLECTIONS.users, ownerUid);
      const safePayload = buildOwnerProfileUpdatePayload(parsed.data);

      if (loadState.docExists) {
        // Respect strict de firestore.rules : ne jamais inclure email ni createdAt lors d'une mise à jour.
        await updateDoc(userRef, {
          ...safePayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        const authEmail = (user.email ?? ownerEmail ?? loadState.email).trim();
        await setDoc(userRef, {
          email: authEmail,
          ...safePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setLoadState((prev) => ({
          ...prev,
          docExists: true,
          email: authEmail,
        }));
      }

      if (safePayload.locale !== locale) {
        setSaveMessage(t('feedback.localeUpdated'));
        router.replace('/dashboard/profile', { locale: safePayload.locale });
        router.refresh();
      } else {
        setSaveMessage(t('feedback.savedSuccess'));
      }
    } catch {
      setSaveError(t('feedback.saveError'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <p className="text-sm font-medium text-slate-600">{t('loading')}</p>
        <div className="h-72 animate-pulse rounded-2xl bg-white motion-reduce:animate-none" />
      </div>
    );
  }

  if (loadState.error) {
    return (
      <section
        role="alert"
        className="space-y-4 rounded-2xl border border-red-300 bg-red-50 p-6 text-red-950"
      >
        <p className="text-sm font-medium">{t('loadError')}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex min-h-11 items-center rounded-xl bg-ocean-navy px-4 py-2 text-sm font-semibold text-white hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('retryButton')}
          </button>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('backToDashboard')}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          <span aria-hidden="true">←</span>
          <span>{t('backToDashboard')}</span>
        </Link>
      </div>

      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8">
        <div className="space-y-1.5 border-b border-slate-100 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
            {t('eyebrow')}
          </p>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-ocean-navy">
            {t('title')}
          </h1>
          <p className="text-sm text-slate-600">{t('subtitle')}</p>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-6 space-y-5">
          <p className="text-xs text-slate-600">
            <span className="font-semibold text-ocean-navy" aria-hidden="true">
              *{' '}
            </span>
            {t('requiredLegend')}
          </p>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-sm font-semibold text-ocean-navy"
            >
              {t('fields.email.label')}
            </label>
            <input
              id="profile-email"
              type="email"
              value={loadState.email}
              readOnly
              aria-readonly="true"
              aria-describedby="profile-email-hint"
              className="mt-1.5 min-h-11 w-full cursor-not-allowed rounded-xl border border-slate-400 bg-pearl-grey px-3.5 py-2 text-sm font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            />
            <p id="profile-email-hint" className="mt-1 text-xs text-slate-600">
              {t('fields.email.immutableHint')}
            </p>
          </div>

          <div>
            <label
              htmlFor="profile-display-name"
              className="block text-sm font-semibold text-ocean-navy"
            >
              {t('fields.displayName.label')}{' '}
              <span className="text-ocean-navy" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="profile-display-name"
              type="text"
              autoComplete="name"
              required
              maxLength={120}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder={t('fields.displayName.placeholder')}
              aria-invalid={Boolean(fieldErrors.displayName)}
              aria-describedby={
                fieldErrors.displayName ? 'profile-display-name-error' : undefined
              }
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            />
            {fieldErrors.displayName ? (
              <p
                id="profile-display-name-error"
                role="alert"
                className="mt-1 text-xs font-medium text-red-700"
              >
                {fieldErrors.displayName}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-sm font-semibold text-ocean-navy"
            >
              {t('fields.phone.label')}{' '}
              <span className="text-ocean-navy" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="profile-phone"
              type="tel"
              autoComplete="tel"
              required
              maxLength={30}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder={t('fields.phone.placeholder')}
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={
                fieldErrors.phone
                  ? 'profile-phone-error profile-phone-hint'
                  : 'profile-phone-hint'
              }
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            />
            <p id="profile-phone-hint" className="mt-1 text-xs text-slate-600">
              {t('fields.phone.hint')}
            </p>
            {fieldErrors.phone ? (
              <p
                id="profile-phone-error"
                role="alert"
                className="mt-1 text-xs font-medium text-red-700"
              >
                {fieldErrors.phone}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-channel"
                className="block text-sm font-semibold text-ocean-navy"
              >
                {t('fields.preferredChannel.label')}{' '}
                <span className="text-ocean-navy" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="profile-channel"
                value={preferredChannel}
                onChange={(event) =>
                  setPreferredChannel(event.target.value as PreferredChannel)
                }
                aria-invalid={Boolean(fieldErrors.preferredChannel)}
                aria-describedby={
                  fieldErrors.preferredChannel
                    ? 'profile-channel-error profile-channel-hint'
                    : 'profile-channel-hint'
                }
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                {PREFERRED_CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>
                    {tChannels(channel)}
                  </option>
                ))}
              </select>
              <p id="profile-channel-hint" className="mt-1 text-xs text-slate-600">
                {t('fields.preferredChannel.hint')}
              </p>
              {fieldErrors.preferredChannel ? (
                <p
                  id="profile-channel-error"
                  role="alert"
                  className="mt-1 text-xs font-medium text-red-700"
                >
                  {fieldErrors.preferredChannel}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="profile-locale"
                className="block text-sm font-semibold text-ocean-navy"
              >
                {t('fields.locale.label')}{' '}
                <span className="text-ocean-navy" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="profile-locale"
                value={preferredLocale}
                onChange={(event) =>
                  setPreferredLocale(event.target.value as SupportedLocale)
                }
                aria-invalid={Boolean(fieldErrors.locale)}
                aria-describedby={
                  fieldErrors.locale
                    ? 'profile-locale-error profile-locale-hint'
                    : 'profile-locale-hint'
                }
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc} value={loc}>
                    {tLocales(loc)}
                  </option>
                ))}
              </select>
              <p id="profile-locale-hint" className="mt-1 text-xs text-slate-600">
                {t('fields.locale.hint')}
              </p>
              {fieldErrors.locale ? (
                <p
                  id="profile-locale-error"
                  role="alert"
                  className="mt-1 text-xs font-medium text-red-700"
                >
                  {fieldErrors.locale}
                </p>
              ) : null}
            </div>
          </div>

          {saveMessage ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-950"
            >
              {saveMessage}
            </div>
          ) : null}

          {saveError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-medium text-red-950"
            >
              {saveError}
            </div>
          ) : null}

          <div className="border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-ocean-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving ? t('actions.savingButton') : t('actions.saveButton')}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
