import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'PortVerif — Conciergerie et vérification nautique (Antibes – Nice)',
  description:
    'Surveillance visuelle au port et comptes rendus horodatés pour propriétaires de bateaux entre Antibes et Nice.',
};

interface RootLayoutProps {
  readonly children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-pearl-grey text-anthracite antialiased">
        {children}
      </body>
    </html>
  );
}
