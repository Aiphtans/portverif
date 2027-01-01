'use client';

import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { CANONICAL_PORT_SLUGS, getAllPorts, isValidPortSlug } from '@/data/ports';
import { Link } from '@/i18n/navigation';
import {
  QUOTE_API_ERROR_CODES,
  QUOTE_FREQUENCIES,
  type QuoteApiErrorCode,
  type QuoteFrequencyValue,
} from '@/lib/schemas/quote';
import { TurnstileWidget } from './TurnstileWidget';

interface QuoteApiSuccessResponse {
  readonly ok: true;
  readonly quoteId: string;
}

interface QuoteApiErrorResponse {
  readonly ok: false;
  readonly errorCode?: string;
  readonly error?: string;
  readonly fieldErrors?: Record<string, readonly string[] | undefined>;
}

type FieldErrors = Partial<Record<string, readonly string[]>>;

const CLIENT_PHONE_REGEX = /^\+?[0-9][0-9 .-]{6,18}[0-9]$/;

const FIELD_INPUT_CLASSES =
  'mt-1.5 w-full rounded-lg border border-slate-500 bg-white px-3.5 py-2.5 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-transparent focus:ring-2 focus:ring-riviera-blue-accessible/20';

function isValidFrequency(value: string): value is QuoteFrequencyValue {
  return (QUOTE_FREQUENCIES as readonly string[]).includes(value);
}

function isKnownApiErrorCode(value: unknown): value is QuoteApiErrorCode {
  return (
    typeof value === 'string' &&
    (QUOTE_API_ERROR_CODES as readonly string[]).includes(value)
  );
}

function getFirstError(fieldErrors: FieldErrors, field: string): string | undefined {
  return fieldErrors[field]?.[0];
}

export function QuoteForm() {
  const locale = useLocale();
  const t = useTranslations('quoteForm');
  const searchParams = useSearchParams();
  const portParam = searchParams.get('port') ?? '';
  const formulaParam = searchParams.get('formule') ?? '';
  const ports = useMemo(() => getAllPorts(locale), [locale]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [portId, setPortId] = useState<string>(() =>
    isValidPortSlug(portParam) ? portParam : '',
  );
  const [boatLengthMeters, setBoatLengthMeters] = useState('');
  const [desiredFrequency, setDesiredFrequency] = useState<string>(() =>
    isValidFrequency(formulaParam) ? formulaParam : '',
  );
  const [message, setMessage] = useState('');
  const [consentRgpd, setConsentRgpd] = useState(false);
  const [website, setWebsite] = useState('');

  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [quoteId, setQuoteId] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const localizedClientSchema = useMemo(
    () =>
      z.object({
        fullName: z
          .string({ error: t('validation.fullName.required') })
          .trim()
          .min(2, t('validation.fullName.min'))
          .max(100, t('validation.fullName.max')),
        email: z
          .string({ error: t('validation.email.required') })
          .trim()
          .toLowerCase()
          .email(t('validation.email.invalid')),
        phone: z
          .string({ error: t('validation.phone.required') })
          .trim()
          .min(8, t('validation.phone.min'))
          .max(20, t('validation.phone.max'))
          .regex(CLIENT_PHONE_REGEX, t('validation.phone.invalidFormat'))
          .refine(
            (value) => {
              const digits = value.replace(/\D/g, '').length;
              return digits >= 8 && digits <= 15;
            },
            { message: t('validation.phone.invalidDigits') },
          ),
        portId: z.enum(CANONICAL_PORT_SLUGS, {
          error: t('validation.portId.invalid'),
        }),
        boatLengthMeters: z
          .union(
            [
              z.number({ error: t('validation.boatLengthMeters.notNumber') }),
              z.string().trim().min(1, t('validation.boatLengthMeters.required')),
            ],
            { error: t('validation.boatLengthMeters.notNumber') },
          )
          .transform((value) => (typeof value === 'number' ? value : Number(value)))
          .pipe(
            z
              .number({ error: t('validation.boatLengthMeters.notNumber') })
              .finite(t('validation.boatLengthMeters.notFinite'))
              .min(4, t('validation.boatLengthMeters.min'))
              .max(60, t('validation.boatLengthMeters.max')),
          ),
        desiredFrequency: z.enum(QUOTE_FREQUENCIES, {
          error: t('validation.desiredFrequency.invalid'),
        }),
        locale: z.enum(['fr', 'en']).default('fr'),
        message: z
          .string()
          .trim()
          .max(1000, t('validation.message.max'))
          .optional()
          .transform((value) => (value && value.length > 0 ? value : undefined)),
        consentRgpd: z.literal(true, {
          error: t('validation.consentRgpd.required'),
        }),
        website: z.string().trim().max(0).optional(),
      }),
    [t],
  );

  const handleTurnstileVerify = useCallback((token: string) => {
    setTurnstileToken(token);
    setGlobalError(null);
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken('');
  }, []);

  const handleTurnstileError = useCallback(() => {
    setTurnstileToken('');
    setGlobalError(t('errors.turnstileFailed'));
  }, [t]);

  const resetForm = (): void => {
    setFullName('');
    setEmail('');
    setPhone('');
    setPortId(isValidPortSlug(portParam) ? portParam : '');
    setBoatLengthMeters('');
    setDesiredFrequency(isValidFrequency(formulaParam) ? formulaParam : '');
    setMessage('');
    setConsentRgpd(false);
    setWebsite('');
    setTurnstileToken('');
    setTurnstileResetKey((prev) => prev + 1);
    setStatus('idle');
    setQuoteId(null);
    setGlobalError(null);
    setFieldErrors({});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setGlobalError(null);
    setFieldErrors({});

    const parsed = localizedClientSchema.safeParse({
      fullName,
      email,
      phone,
      portId,
      boatLengthMeters,
      desiredFrequency,
      locale,
      message,
      consentRgpd,
      website,
    });

    if (!parsed.success) {
      const flattened = z.flattenError(parsed.error);
      setFieldErrors(flattened.fieldErrors);
      setStatus('error');
      setGlobalError(t('errors.fixFields'));
      return;
    }

    if (!turnstileToken) {
      setStatus('error');
      setGlobalError(t('errors.turnstileRequired'));
      return;
    }

    setStatus('submitting');

    try {
      const response = await fetch('/api/quotes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...parsed.data,
          website,
          turnstileToken,
        }),
      });

      const body = (await response.json()) as QuoteApiSuccessResponse | QuoteApiErrorResponse;

      if (!response.ok || !body.ok) {
        const errorBody = body as QuoteApiErrorResponse;
        setFieldErrors(errorBody.fieldErrors ?? {});
        setStatus('error');
        const resolvedError = isKnownApiErrorCode(errorBody.errorCode)
          ? t(`errors.api.${errorBody.errorCode}`)
          : (errorBody.error ?? t('errors.submitFailed'));
        setGlobalError(resolvedError);
        setTurnstileToken('');
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      setQuoteId(body.quoteId);
      setStatus('success');
      setTurnstileToken('');
    } catch {
      setStatus('error');
      setGlobalError(t('errors.networkError'));
      setTurnstileToken('');
      setTurnstileResetKey((prev) => prev + 1);
    }
  };

  if (status === 'success' && quoteId) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm"
      >
        <p className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-800">
          {t('success.badge')}
        </p>
        <h2 className="mt-4 text-2xl font-bold text-ocean-navy">{t('success.title')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-anthracite">
          {t.rich('success.reference', {
            quoteId,
            ref: (chunks) => <strong className="font-mono text-ocean-navy">{chunks}</strong>,
          })}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('success.nextSteps')}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('success.newRequest')}
          </button>
          <Link
            href="/"
            className="rounded-lg border border-slate-500 bg-white px-4 py-2.5 text-sm font-semibold text-anthracite transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('success.backHome')}
          </Link>
        </div>
      </div>
    );
  }

  const messageError = getFirstError(fieldErrors, 'message');
  const messageDescribedBy = messageError ? 'err-message hint-message' : 'hint-message';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <p className="text-xs font-medium text-slate-600">
        <span className="text-red-700" aria-hidden="true">
          *{' '}
        </span>
        {t('requiredLegend')}
      </p>

      {globalError ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          {globalError}
        </div>
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="quote-fullName" className="block text-sm font-semibold text-ocean-navy">
            {t('fields.fullName.label')} <span className="text-red-700">*</span>
          </label>
          <input
            id="quote-fullName"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={Boolean(getFirstError(fieldErrors, 'fullName'))}
            aria-describedby={getFirstError(fieldErrors, 'fullName') ? 'err-fullName' : undefined}
            className={FIELD_INPUT_CLASSES}
            placeholder={t('fields.fullName.placeholder')}
          />
          {getFirstError(fieldErrors, 'fullName') ? (
            <p id="err-fullName" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'fullName')}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="quote-email" className="block text-sm font-semibold text-ocean-navy">
            {t('fields.email.label')} <span className="text-red-700">*</span>
          </label>
          <input
            id="quote-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(getFirstError(fieldErrors, 'email'))}
            aria-describedby={getFirstError(fieldErrors, 'email') ? 'err-email' : undefined}
            className={FIELD_INPUT_CLASSES}
            placeholder={t('fields.email.placeholder')}
          />
          {getFirstError(fieldErrors, 'email') ? (
            <p id="err-email" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'email')}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="quote-phone" className="block text-sm font-semibold text-ocean-navy">
            {t('fields.phone.label')} <span className="text-red-700">*</span>
          </label>
          <input
            id="quote-phone"
            name="phone"
            type="tel"
            required
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={Boolean(getFirstError(fieldErrors, 'phone'))}
            aria-describedby={getFirstError(fieldErrors, 'phone') ? 'err-phone' : undefined}
            className={FIELD_INPUT_CLASSES}
            placeholder={t('fields.phone.placeholder')}
          />
          {getFirstError(fieldErrors, 'phone') ? (
            <p id="err-phone" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'phone')}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="quote-portId" className="block text-sm font-semibold text-ocean-navy">
            {t('fields.portId.label')} <span className="text-red-700">*</span>
          </label>
          <select
            id="quote-portId"
            name="portId"
            required
            value={portId}
            onChange={(e) => setPortId(e.target.value)}
            aria-invalid={Boolean(getFirstError(fieldErrors, 'portId'))}
            aria-describedby={getFirstError(fieldErrors, 'portId') ? 'err-portId' : undefined}
            className={FIELD_INPUT_CLASSES}
          >
            <option value="">{t('fields.portId.placeholder')}</option>
            {ports.map((port) => (
              <option key={port.slug} value={port.slug}>
                {port.name} — {port.city}
              </option>
            ))}
          </select>
          {getFirstError(fieldErrors, 'portId') ? (
            <p id="err-portId" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'portId')}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="quote-boatLengthMeters"
            className="block text-sm font-semibold text-ocean-navy"
          >
            {t('fields.boatLengthMeters.label')} <span className="text-red-700">*</span>
          </label>
          <input
            id="quote-boatLengthMeters"
            name="boatLengthMeters"
            type="number"
            inputMode="decimal"
            min={4}
            max={60}
            step={0.1}
            required
            value={boatLengthMeters}
            onChange={(e) => setBoatLengthMeters(e.target.value)}
            aria-invalid={Boolean(getFirstError(fieldErrors, 'boatLengthMeters'))}
            aria-describedby={
              getFirstError(fieldErrors, 'boatLengthMeters') ? 'err-boatLengthMeters' : undefined
            }
            className={FIELD_INPUT_CLASSES}
            placeholder={t('fields.boatLengthMeters.placeholder')}
          />
          {getFirstError(fieldErrors, 'boatLengthMeters') ? (
            <p id="err-boatLengthMeters" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'boatLengthMeters')}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="quote-desiredFrequency"
            className="block text-sm font-semibold text-ocean-navy"
          >
            {t('fields.desiredFrequency.label')} <span className="text-red-700">*</span>
          </label>
          <select
            id="quote-desiredFrequency"
            name="desiredFrequency"
            required
            value={desiredFrequency}
            onChange={(e) => setDesiredFrequency(e.target.value)}
            aria-invalid={Boolean(getFirstError(fieldErrors, 'desiredFrequency'))}
            aria-describedby={
              getFirstError(fieldErrors, 'desiredFrequency') ? 'err-desiredFrequency' : undefined
            }
            className={FIELD_INPUT_CLASSES}
          >
            <option value="">{t('fields.desiredFrequency.placeholder')}</option>
            {QUOTE_FREQUENCIES.map((freq) => (
              <option key={freq} value={freq}>
                {t(`frequencyLabels.${freq}`)}
              </option>
            ))}
          </select>
          {getFirstError(fieldErrors, 'desiredFrequency') ? (
            <p id="err-desiredFrequency" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'desiredFrequency')}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label htmlFor="quote-message" className="block text-sm font-semibold text-ocean-navy">
          {t('fields.message.label')}
        </label>
        <textarea
          id="quote-message"
          name="message"
          rows={4}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(messageError)}
          aria-describedby={messageDescribedBy}
          className={FIELD_INPUT_CLASSES}
          placeholder={t('fields.message.placeholder')}
        />
        <p id="hint-message" className="mt-1 text-xs text-slate-600">
          {t('fields.message.securityHint')}
        </p>
        {messageError ? (
          <p id="err-message" className="mt-1.5 text-xs font-medium text-red-700">
            {messageError}
          </p>
        ) : null}
      </div>

      {/* Champ honeypot anti-bot : doit impérativement rester vide */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="quote-website">{t('fields.honeypot.label')}</label>
        <input
          id="quote-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div>
        <div className="flex items-start gap-2">
          <span className="inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center">
            <input
              id="quote-consentRgpd"
              name="consentRgpd"
              type="checkbox"
              required
              checked={consentRgpd}
              onChange={(e) => setConsentRgpd(e.target.checked)}
              aria-invalid={Boolean(getFirstError(fieldErrors, 'consentRgpd'))}
              aria-describedby={
                getFirstError(fieldErrors, 'consentRgpd') ? 'err-consentRgpd' : undefined
              }
              className="h-5 w-5 rounded border border-slate-500 accent-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible focus:ring-2 focus:ring-riviera-blue-accessible/30"
            />
          </span>
          <label htmlFor="quote-consentRgpd" className="text-sm leading-relaxed text-anthracite">
            {t.rich('fields.consentRgpd', {
              privacyLink: (chunks) => (
                <Link
                  href="/legal/confidentialite"
                  className="font-semibold text-riviera-blue-accessible underline hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                >
                  {chunks}
                </Link>
              ),
            })}{' '}
            <span className="text-red-700">*</span>
          </label>
        </div>
        {getFirstError(fieldErrors, 'consentRgpd') ? (
          <p id="err-consentRgpd" className="mt-1.5 text-xs font-medium text-red-700">
            {getFirstError(fieldErrors, 'consentRgpd')}
          </p>
        ) : null}
      </div>

      <TurnstileWidget
        language={locale}
        resetKey={turnstileResetKey}
        onVerify={handleTurnstileVerify}
        onExpire={handleTurnstileExpire}
        onError={handleTurnstileError}
      />

      <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-600">{t('actions.disclaimer')}</p>
        <button
          type="submit"
          disabled={status === 'submitting'}
          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-ocean-navy px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === 'submitting' ? t('actions.submitting') : t('actions.submit')}
        </button>
      </div>
    </form>
  );
}
