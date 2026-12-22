import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { showToast } from '../components/Toaster';
import { useSeo } from '../utils/seo';
import { BRAND_NAME } from '../config/brand';

/**
 * Email-confirmation handler for Anime Sky accounts.
 * Verifies the Supabase token/code and lets the user continue straight to sign in.
 */
const AuthConfirm: React.FC = () => {
  useSeo({
    title: `Confirming Account | ${BRAND_NAME}`,
    description: `Confirming your ${BRAND_NAME} account.`,
    canonicalPath: '/auth/confirm',
    noindex: true,
  });
  const [state, setState] = useState<'verifying' | 'verified' | 'error'>('verifying');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const tokenHash = params.get('token_hash') || hash.get('token_hash') || '';
    const type = (params.get('type') || hash.get('type') || 'signup') as
      | 'signup'
      | 'email'
      | 'recovery';
    const code = params.get('code') || hash.get('code');

    if (!isSupabaseConfigured || (!tokenHash && !code)) {
      setState('error');
      return;
    }
    void (async () => {
      try {
        const callback = code
          ? supabase.auth.exchangeCodeForSession(code)
          : supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type,
            });
        const { error } = await callback;
        setState(error ? 'error' : 'verified');
        if (!error) {
          showToast('Email verified. You can sign in now.', {
            type: 'success',
          });
        }
      } catch {
        setState('error');
      }
    })();
  }, []);

  return (
    <div
      style={{
        minHeight: '70vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        textAlign: 'center',
        padding: 24,
      }}
    >
      <h1
        style={{
          fontSize: 26,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          color: 'var(--global-text)',
        }}
      >
        {state === 'verifying' && 'Verifying your email…'}
        {state === 'verified' && 'Email verified ✓'}
        {state === 'error' && 'We could not verify this link'}
      </h1>
      <p
        style={{
          color: 'var(--global-text-muted-strong)',
          maxWidth: 480,
          lineHeight: 1.5,
        }}
      >
        {state === 'verifying' &&
          'One moment — confirming your account with the server.'}
        {state === 'verified' &&
          `Your ${BRAND_NAME} account is confirmed. You can sign in now with your email and password.`}
        {state === 'error' &&
          `This confirmation link is invalid or has expired. Open the latest email from ${BRAND_NAME} and try again, or request a new verification email when signing in.`}
      </p>
      <div
        style={{
          display: 'flex',
          gap: 10,
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <Link
          to='/login'
          style={{
            padding: '12px 22px',
            borderRadius: 10,
            background: 'var(--primary-accent)',
            color: 'var(--global-primary-bg)',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Go to sign in
        </Link>
        <Link
          to='/'
          style={{
            padding: '12px 22px',
            borderRadius: 10,
            border: '1px solid var(--global-border-color)',
            color: 'var(--global-text)',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
};

export default AuthConfirm;
