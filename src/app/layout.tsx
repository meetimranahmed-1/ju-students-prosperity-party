import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'JU Students Prosperity Party — Public Website & Membership Portal',
  description:
    'Official public portal for JU Students Prosperity Party: party history, Medemer philosophy, vision and mission, announcements, educational PDFs, and voluntary student membership requests.',
  openGraph: {
    title: 'JU Students Prosperity Party',
    description:
      'Explore party history, Medemer philosophy, official announcements, educational PDFs, and submit a voluntary student membership request.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.className}>
      <body className="min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
