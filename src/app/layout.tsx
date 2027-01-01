import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Conciergerie et vérification technique nautique (Antibes – Nice)`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    'Surveillance visuelle au port, rondes pré/post-BMS et comptes rendus photographiques horodatés pour propriétaires de bateaux entre Antibes et Nice.',
};

interface RootLayoutProps {
  readonly children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="fr">
      <body className="flex min-h-screen flex-col bg-pearl-grey text-anthracite antialiased">
        {children}
      </body>
    </html>
  );
}
