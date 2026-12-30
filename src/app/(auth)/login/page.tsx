import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerAuthContext } from '@/lib/auth/session';
import { CRM_ICONS, CRM_NAME } from '@/lib/brand';
import { LoginForm } from './LoginForm';

export const metadata: Metadata = {
  title: `Sign in | ${CRM_NAME}`,
  icons: CRM_ICONS,
};

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ reason?: string }>;
}) {
  const authContext = await getServerAuthContext();
  if (authContext) {
    redirect('/dashboard');
  }

  const resolvedParams = searchParams ? await searchParams : undefined;
  return <LoginForm reason={resolvedParams?.reason} />;
}
