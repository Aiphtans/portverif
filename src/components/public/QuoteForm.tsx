'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { ALL_PORTS, isValidPortSlug } from '@/data/ports';
import {
  QUOTE_FREQUENCIES,
  QUOTE_FREQUENCY_LABELS,
  quoteSchema,
  type QuoteFrequencyValue,
} from '@/lib/schemas/quote';
import { TurnstileWidget } from './TurnstileWidget';

interface QuoteApiSuccessResponse {
  readonly ok: true;
  readonly quoteId: string;
}

interface QuoteApiErrorResponse {
  readonly ok: false;
  readonly error?: string;
  readonly fieldErrors?: Record<string, readonly string[] | undefined>;
}

type FieldErrors = Partial<Record<string, readonly string[]>>;

function isValidFrequency(value: string): value is QuoteFrequencyValue {
  return (QUOTE_FREQUENCIES as readonly string[]).includes(value);
}

function getFirstError(fieldErrors: FieldErrors, field: string): string | undefined {
  return fieldErrors[field]?.[0];
}

export function QuoteForm() {
  const searchParams = useSearchParams();
  const portParam = searchParams.get('port') ?? '';
  const formulaParam = searchParams.get('formule') ?? '';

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

  const handleTurnstileVerify = useCallback((token: string) => {
    setTurnstileToken(token);
    setGlobalError((prev) =>
      prev?.includes('anti-spam') ? null : prev,
    );
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken('');
  }, []);

  const handleTurnstileError = useCallback(() => {
    setTurnstileToken('');
    setGlobalError('La vérification anti-spam a rencontré un problème. Veuillez réessayer.');
  }, []);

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

    const parsed = quoteSchema.safeParse({
      fullName,
      email,
      phone,
      portId,
      boatLengthMeters,
      desiredFrequency,
      message,
      consentRgpd,
      website,
    });

    if (!parsed.success) {
      const flattened = z.flattenError(parsed.error);
      setFieldErrors(flattened.fieldErrors);
      setStatus('error');
      setGlobalError('Veuillez corriger les champs signalés avant l’envoi.');
      return;
    }

    if (!turnstileToken) {
      setStatus('error');
      setGlobalError(
        'Veuillez valider la vérification anti-spam Cloudflare Turnstile avant de soumettre la demande.',
      );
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
        setGlobalError(
          errorBody.error ?? 'Impossible d’enregistrer votre demande pour le moment.',
        );
        setTurnstileToken('');
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      setQuoteId(body.quoteId);
      setStatus('success');
      setTurnstileToken('');
    } catch {
      setStatus('error');
      setGlobalError(
        'Erreur réseau lors de l’envoi de votre demande. Veuillez vérifier votre connexion et réessayer.',
      );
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
          Demande enregistrée
        </p>
        <h2 className="mt-4 text-2xl font-bold text-ocean-navy">
          Merci, votre demande de devis a bien été transmise.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-anthracite">
          Votre dossier porte la référence suivante :{' '}
          <strong className="font-mono text-ocean-navy">{quoteId}</strong>.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          L’équipe PortVerif étudiera votre demande en fonction du port sélectionné, de la longueur
          du navire et de la fréquence demandée avant de vous transmettre une proposition détaillée.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible"
          >
            Envoyer une autre demande
          </button>
          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-anthracite transition-colors hover:bg-pearl-grey"
          >
            Retour à l’accueil
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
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
            Nom et prénom <span className="text-red-600">*</span>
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
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-anthracite focus:border-riviera-blue-accessible focus:outline-none focus:ring-2 focus:ring-riviera-blue-accessible/20"
            placeholder="Jean Dupont"
          />
          {getFirstError(fieldErrors, 'fullName') ? (
            <p id="err-fullName" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'fullName')}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="quote-email" className="block text-sm font-semibold text-ocean-navy">
            Adresse email <span className="text-red-600">*</span>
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
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-anthracite focus:border-riviera-blue-accessible focus:outline-none focus:ring-2 focus:ring-riviera-blue-accessible/20"
            placeholder="proprietaire@exemple.fr"
          />
          {getFirstError(fieldErrors, 'email') ? (
            <p id="err-email" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'email')}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="quote-phone" className="block text-sm font-semibold text-ocean-navy">
            Téléphone <span className="text-red-600">*</span>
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
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-anthracite focus:border-riviera-blue-accessible focus:outline-none focus:ring-2 focus:ring-riviera-blue-accessible/20"
            placeholder="+33 6 12 34 56 78"
          />
          {getFirstError(fieldErrors, 'phone') ? (
            <p id="err-phone" className="mt-1.5 text-xs font-medium text-red-700">
              {getFirstError(fieldErrors, 'phone')}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="quote-portId" className="block text-sm font-semibold text-ocean-navy">
            Port d’attache <span className="text-red-600">*</span>
          </label>
          <select
            id="quote-portId"
            name="portId"
            required
            value={portId}
            onChange={(e) => setPortId(e.target.value)}
            aria-invalid={Boolean(getFirstError(fieldErrors, 'portId'))}
            aria-describedby={getFirstError(fieldErrors, 'portId') ? 'err-portId' : undefined}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-anthracite focus:border-riviera-blue-accessible focus:outline-none focus:ring-2 focus:ring-riviera-blue-accessible/20"
          >
            <option value="">Sélectionner un port...</option>
            {ALL_PORTS.map((port) => (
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
            Longueur du navire (en mètres, 4 à 60 m) <span className="text-red-600">*</span>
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
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-anthracite focus:border-riviera-blue-accessible focus:outline-none focus:ring-2 focus:ring-riviera-blue-accessible/20"
            placeholder="10.5"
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
            Fréquence souhaitée <span className="text-red-600">*</span>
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
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-anthracite focus:border-riviera-blue-accessible focus:outline-none focus:ring-2 focus:ring-riviera-blue-accessible/20"
          >
            <option value="">Choisir une fréquence...</option>
            {QUOTE_FREQUENCIES.map((freq) => (
              <option key={freq} value={freq}>
                {QUOTE_FREQUENCY_LABELS[freq]}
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
          Précisions complémentaires (type de bateau, besoins particuliers)
        </label>
        <textarea
          id="quote-message"
          name="message"
          rows={4}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(getFirstError(fieldErrors, 'message'))}
          aria-describedby={getFirstError(fieldErrors, 'message') ? 'err-message' : undefined}
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-anthracite focus:border-riviera-blue focus:outline-none focus:ring-2 focus:ring-riviera-blue/20"
          placeholder="Ex. Voilier 11 m, vigilance particulière après coup de vent. Ne saisissez ni code de ponton ni code d’alarme ici."
        />
        <p className="mt-1 text-xs text-slate-500">
          Par sécurité, ne saisissez aucun code d’accès ponton ni information de clé dans ce
          formulaire public.
        </p>
        {getFirstError(fieldErrors, 'message') ? (
          <p id="err-message" className="mt-1.5 text-xs font-medium text-red-700">
            {getFirstError(fieldErrors, 'message')}
          </p>
        ) : null}
      </div>

      {/* Champ honeypot anti-bot : doit impérativement rester vide */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="quote-website">Site web</label>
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
        <div className="flex items-start gap-3">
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
            className="mt-1 h-4 w-4 rounded border-slate-300 text-ocean-navy focus:ring-riviera-blue"
          />
          <label htmlFor="quote-consentRgpd" className="text-sm leading-relaxed text-anthracite">
            J’accepte que mes données soient traitées par PortVerif uniquement pour étudier et
            répondre à ma demande de devis, conformément à la{' '}
            <Link
              href="/legal/confidentialite"
              className="font-semibold text-riviera-blue-accessible underline hover:text-ocean-navy"
            >
              politique de confidentialité
            </Link>
            . <span className="text-red-600">*</span>
          </label>
        </div>
        {getFirstError(fieldErrors, 'consentRgpd') ? (
          <p id="err-consentRgpd" className="mt-1.5 text-xs font-medium text-red-700">
            {getFirstError(fieldErrors, 'consentRgpd')}
          </p>
        ) : null}
      </div>

      <TurnstileWidget
        resetKey={turnstileResetKey}
        onVerify={handleTurnstileVerify}
        onExpire={handleTurnstileExpire}
        onError={handleTurnstileError}
      />

      <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-600">
          Les visites PortVerif sont des constats visuels horodatés, sans valeur d’expertise
          technique ou réglementaire.
        </p>
        <button
          type="submit"
          disabled={status === 'submitting'}
          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-ocean-navy px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === 'submitting' ? 'Envoi en cours...' : 'Envoyer la demande de devis'}
        </button>
      </div>
    </form>
  );
}
