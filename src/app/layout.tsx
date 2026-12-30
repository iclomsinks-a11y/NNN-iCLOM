import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { I18nProvider } from '@/contexts/I18nContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ChunkErrorRecovery } from '@/components/ChunkErrorRecovery';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'NNNiCLOM · iCLOM Executive Vault',
  description: 'Plataforma empresarial bilingüe (ES/ZH) de acuerdos NNN, bóveda documental y chat técnico en tiempo real.',
  openGraph: {
    title: 'NNNiCLOM · iCLOM Executive Vault',
    description: 'Plataforma empresarial bilingüe (ES/ZH) de acuerdos NNN, bóveda documental y chat técnico en tiempo real.',
    type: 'website',
  },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/iclom-i-white.png', sizes: '512x512', type: 'image/png' },
      { url: '/icons/iclom-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/icons/iclom-192.png',
    shortcut: '/icons/iclom-i-white.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'NNNiCLOM',
  },
};

export const viewport: Viewport = {
  themeColor: '#1c1c1e',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} dark`} suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-blue-500/20" suppressHydrationWarning>
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>
              <ChunkErrorRecovery />
              <ServiceWorkerRegister />
              {children}
            </AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
