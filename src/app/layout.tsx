import React, { Suspense } from 'react';
import { InlineScript } from '@/components/ui/InlineScript';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Fraunces, Inter } from 'next/font/google';
import './globals.css';
import { NavigationProgress } from '@/components/ui/NavigationProgress';
import { NumberInputScrollLock } from '@/components/ui/NumberInputScrollLock';
import { isPlatformHost, normalizeHostname } from '@/lib/domains/normalize';
import { getPageLoaderPropsForRequest, isPublicSitePath } from '@/services/pageLoaderService';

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

// Runs before first paint: on a tenant custom domain, flags <html>. The loader
// name normally comes from the server (the agency's Company Name); only when it
// is missing does the script fall back to the domain (e.g. "9pillars" + ".com").
// Also clears the old "visited pages" list that used to hide the loader on repeat visits.
const hostScript = `(function(){try{
localStorage.removeItem('site-visited-pages');
}catch(e){}})();
(function(){try{
var h=location.hostname.toLowerCase().replace(/\\.+$/,'');
if(!h||${JSON.stringify(PLATFORM_HOSTS)}.indexOf(h)!==-1)return;
var d=h.replace(/^www\\./,''),i=d.indexOf('.');
var b=i>0?d.slice(0,i):d,s=i>0?d.slice(i):'';
var r=document.documentElement;
r.setAttribute('data-custom-domain','');
if(r.style.getPropertyValue('--cd-brand'))return;
r.style.setProperty('--cd-brand',JSON.stringify(b));
r.style.setProperty('--cd-suffix',JSON.stringify(s));
}catch(e){}})();`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Public website pages (any page on a custom domain, /portal-* elsewhere)
  // use the branded loader, themed for the agency (Website Management →
  // Page Loader); CRM pages keep the standard loader.
  const requestHeaders = await headers();
  const host = (requestHeaders.get('x-forwarded-host') || requestHeaders.get('host') || '')
    .split(',')[0]
    .trim();
  const pathname = requestHeaders.get('x-pathname') || '';
  const query = new URLSearchParams(requestHeaders.get('x-search') || '');
  const hostname = normalizeHostname(host);
  const isPublicSite =
    (Boolean(hostname) && !isPlatformHost(hostname)) || isPublicSitePath(pathname);
  const loader = isPublicSite
    ? await getPageLoaderPropsForRequest({
        host,
        agency: query.get('agency'),
        adminId: query.get('adminId'),
      })
    : null;

  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable}`}
      suppressHydrationWarning
      data-public-site={isPublicSite ? '' : undefined}
      style={loader?.style}
    >
      <head>
        <InlineScript html={hostScript} />
      </head>
      <body className="min-h-screen bg-paper text-ink font-sans antialiased">
        <NumberInputScrollLock />
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
