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

const PRE_HYDRATION_RECOVERY_SCRIPT = `(function(){try{var h=location.hostname;if((h==='localhost'||h==='127.0.0.1'||h.indexOf('ais-dev-')===0)&&'serviceWorker'in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister();});}).catch(function(){});if('caches'in window){caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k);});}).catch(function(){});}}var k='iclom_chunk_reload_ts';function r(){try{var last=Number(sessionStorage.getItem(k)||'0');var now=Date.now();if(now-last<15000)return;sessionStorage.setItem(k,String(now));location.reload();}catch(e){}}window.addEventListener('error',function(e){var t=e&&e.target;if(t&&t.tagName==='SCRIPT'&&t.src&&t.src.indexOf('/_next/static/chunks/')!==-1){r();return;}var msg=String((e&&e.message)||(e&&e.error&&e.error.message)||'');var nm=String((e&&e.error&&e.error.name)||'');if(nm==='ChunkLoadError'||/ChunkLoadError|Loading chunk .* failed/i.test(msg)){r();}},true);window.addEventListener('unhandledrejection',function(e){var reason=e&&e.reason;var msg=String((reason&&reason.message)||reason||'');var nm=String((reason&&reason.name)||'');if(nm==='ChunkLoadError'||/ChunkLoadError|Loading chunk .* failed/i.test(msg)){r();}});}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} dark`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_HYDRATION_RECOVERY_SCRIPT }} />
      </head>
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
