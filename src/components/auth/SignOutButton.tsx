'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';

export function SignOutButton({ className }: { readonly className?: string }) {
  const t = useTranslations('auth');
  const { signOutAll } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async (): Promise<void> => {
    setError(null);
    setPending(true);
    try {
      const result = await signOutAll();
      if (!result.ok) {
        setError(t('signOutFailed'));
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1.5">
      <button
        type="button"
        disabled={pending}
        onClick={handleClick}
        className={
          className ??
          'inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60'
        }
      >
        {pending ? t('signingOut') : t('signOut')}
      </button>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
