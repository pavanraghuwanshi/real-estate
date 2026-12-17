import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Fraunces, Inter } from 'next/font/google';
import './globals.css';
import { NavigationProgress } from '@/components/ui/NavigationProgress';
import { NumberInputScrollLock } from '@/components/ui/NumberInputScrollLock';
import { normalizeHostname } from '@/lib/domains/normalize';
import { PageVisitTracker } from '@/components/ui/FirstVisitLoader';
import { getPageLoaderPropsForHost } from '@/services/pageLoaderService';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
  weight: ['600', '700', '800'],
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Real Estate CRM & Admin Portal',
  description: 'Enterprise Real Estate CRM - Phase 1: Authentication, Staff Management, Roles & Permissions',
};

const PLATFORM_HOSTS = [
  'localhost',
  '127.0.0.1',
  '[::1]',
  '::1',
  normalizeHostname(process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || ''),
].filter(Boolean);

// Runs before first paint: on a tenant custom domain, flags <html> and exposes
// the domain (e.g. "9pillars" + ".com") as CSS variables for HostAwareLoader.
// Also flags <html data-page-visited> when this page was opened before, so the
// full-screen loader only appears on a visitor's first visit (FirstVisitLoader).
const hostScript = `(function(){try{
var v=JSON.parse(localStorage.getItem(${JSON.stringify("site-visited-pages")})||'[]');
if(Array.isArray(v)&&v.indexOf(location.pathname)!==-1)document.documentElement.setAttribute('data-page-visited','');
}catch(e){}})();
(function(){try{
var h=location.hostname.toLowerCase().replace(/\\.+$/,'');
if(!h||${JSON.stringify(PLATFORM_HOSTS)}.indexOf(h)!==-1)return;
var d=h.replace(/^www\\./,''),i=d.indexOf('.');
var b=i>0?d.slice(0,i):d,s=i>0?d.slice(i):'';
var r=document.documentElement;
r.setAttribute('data-custom-domain','');
r.style.setProperty('--cd-brand',JSON.stringify(b));
r.style.setProperty('--cd-suffix',JSON.stringify(s));
}catch(e){}})();`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // On a tenant custom domain, apply the agency's chosen page-loader style,
  // texts, logo and colours (Website Management → Page Loader).
  const requestHeaders = await headers();
  const host = (requestHeaders.get('x-forwarded-host') || requestHeaders.get('host') || '')
    .split(',')[0]
    .trim();
  const loader = await getPageLoaderPropsForHost(host);

  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable}`}
      suppressHydrationWarning
      {...loader?.attrs}
      style={loader?.style}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: hostScript }} />
      </head>
      <body className="min-h-screen bg-paper text-ink font-sans antialiased">
        <NumberInputScrollLock />
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <PageVisitTracker />
        {children}
      </body>
    </html>
  );
}
