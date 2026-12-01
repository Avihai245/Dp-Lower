'use client';
import { isEmail, type Locale } from '@dpl/core';
import { createBrowserSupabase } from '@dpl/db/browser';
import { s, x } from '@dpl/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Link } from '@/i18n/navigation';
import { AUTH_BUTTON, AUTH_H1, AUTH_INPUT, AUTH_KICKER, AUTH_LABEL, AuthShell, HEADER_LINK } from './AuthShell';
import { localizePath } from './logic/paths';
import { CheckIcon, SANS } from './ui';

type Mode = 'form' | 'code';
/** The lead this browser already holds (the visitor who just finished the funnel), read from its cookie by the page. */
export interface KnownLead {
  email: string;
  accountCreated: boolean;
  passwordSet: boolean;
}
type Notice = 'rateLimited' | 'network' | 'generic' | 'link' | 'oauth' | 'accountExists' | null;

const BACK_LINK = `background: none; border: 0; padding: 0; ${SANS}; font-size: 14px; color: #736d64; cursor: pointer; border-bottom: 1px solid #ece6dc`;
/** Supabase sends a 6-digit code by default (Authentication, Email OTP length); accept 6 to 10 in case that is changed. */
const CODE = /^\d{6,10}$/;

/**
 * "Follow your case.": the applicant (or a member of staff) types their email, Supabase emails them a one-time code,
 * they type it here and are signed in. No password and no Google. Only an address that already has an account gets a
 * code (shouldCreateUser: false); the screen moves to the code step either way, so it never tells a stranger whether
 * an address is on file. Staff who protect the account with an authenticator app still owe its code (/verify).
 */
export function SignInForm({ next, error, mainSiteUrl, known, logoAlt }: { next: string | null; error: 'link' | 'oauth' | 'accountExists' | 'generic' | null; mainSiteUrl: string | null; known: KnownLead | null; logoAlt: string }) {
  const t = useTranslations('auth');
  const locale = useLocale() as Locale;
  const [mode, setMode] = useState<Mode>('form');
  const [email, setEmail] = useState(known?.accountCreated ? known.email : '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailLeft, setEmailLeft] = useState(false);
  const [badCode, setBadCode] = useState(false);
  const [resent, setResent] = useState(false);
  const [notice, setNotice] = useState<Notice>(error);

  const emailOk = isEmail(email);
  const codeOk = CODE.test(code);
  // the button stays disabled until the address is valid (the design); say why once the field was left
  const emailNote = emailLeft && email.trim() !== '' && !emailOk ? (
    <p id="si-email-note" role="alert" style={s('font-size: 13px; line-height: 1.45; color: #a03a2c; margin: 6px 0 0')}>{t('signIn.emailInvalid')}</p>
  ) : null;

  /** Ask Supabase to email a code. A rate limit or a network failure is shown; "no such account" is not (see above). */
  async function requestCode(): Promise<boolean> {
    const { error: otpError } = await createBrowserSupabase().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    if (!otpError) return true;
    if (otpError.status === 429) setNotice('rateLimited');
    else if (otpError.name === 'AuthRetryableFetchError' || otpError.status === 0) setNotice('network');
    else if (otpError.status !== undefined && otpError.status >= 500) setNotice('generic');
    else return true; // e.g. "Signups not allowed for otp": the address has no account, behave as if a code was sent
    return false;
  }

  async function sendCode(e: FormEvent) {
    e.preventDefault();
    if (!emailOk || busy) return;
    setBusy(true);
    setNotice(null);
    const ok = await requestCode();
    setBusy(false);
    if (ok) {
      setCode('');
      setBadCode(false);
      setResent(false);
      setMode('code');
    }
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    setBadCode(false);
    const ok = await requestCode();
    setBusy(false);
    if (ok) setResent(true);
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!codeOk || busy) return;
    setBusy(true);
    setNotice(null);
    setBadCode(false);
    const supabase = createBrowserSupabase();
    const { error: verifyError } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    if (verifyError) {
      setBusy(false);
      if (verifyError.status === 429) setNotice('rateLimited');
      else setBadCode(true);
      return;
    }
    // a member of staff who protects the account with an authenticator app owes its code before anything else opens
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level?.nextLevel === 'aal2' && level.currentLevel !== 'aal2') {
      window.location.assign(localizePath(`/verify?next=${encodeURIComponent(next ?? '/admin')}`, locale));
      return;
    }
    const { data: staff } = await supabase.rpc('is_staff');
    const destination = next ?? (staff === true ? '/admin' : '/portal');
    // a full navigation: the server must see the new session cookie, and nothing cached may answer for the protected page
    window.location.assign(localizePath(destination, locale));
  }

  const banner = notice && (
    <p role="alert" style={s('font-size: 14px; line-height: 1.55; color: #a3462f; margin: 0 0 20px')}>
      {t(`signIn.notice.${notice}`)}
    </p>
  );
  const sendDisabled = !emailOk || busy;
  const verifyDisabled = !codeOk || busy;

  return (
    <AuthShell
      logoAlt={logoAlt}
      width={460}
      header={
        mainSiteUrl ? (
          <a href={mainSiteUrl} style={s(HEADER_LINK)}>{t('signIn.backToSite')}</a>
        ) : (
          <Link href="/" style={s(HEADER_LINK)}>{t('signIn.backToSite')}</Link>
        )
      }
    >
      <div style={s(AUTH_KICKER)}>{t('signIn.kicker')}</div>
      <h1 data-h1 style={s(AUTH_H1)}>{t('signIn.title')}</h1>
      <p style={s('font-size: 15.5px; line-height: 1.65; color: #736d64; margin: 0 0 26px')}>{t(`signIn.lede.${mode}`)}</p>

      {mode === 'form' && (
        <form noValidate onSubmit={sendCode}>
          {banner}
          <div style={s('margin-bottom: 24px')}>
            <label htmlFor="si-email" style={s(AUTH_LABEL)}>{t('signIn.email')}</label>
            <input id="si-email" aria-invalid={emailNote ? true : undefined} aria-describedby={emailNote ? 'si-email-note' : undefined} onBlur={() => setEmailLeft(true)} type="email" name="email" dir="ltr" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); setNotice(null); }} placeholder={t('signIn.emailPlaceholder')} style={s(AUTH_INPUT)} />
            {emailNote}
          </div>
          <button type="submit" className="btn" disabled={sendDisabled} aria-busy={busy} style={s(`${AUTH_BUTTON}; opacity: ${emailOk ? (busy ? 0.6 : 1) : 0.35}; pointer-events: ${sendDisabled ? 'none' : 'auto'}`)}>
            {t('signIn.sendCode')}
          </button>
          <div style={s('margin-top: 22px; padding-top: 20px; border-top: 1px solid #ece6dc; font-size: 13px; line-height: 1.6; color: #736d64')}>
            {known?.accountCreated ? t('signIn.noAccount.known') : t('signIn.noAccount.unknown')}
          </div>
        </form>
      )}

      {mode === 'code' && (
        <form noValidate onSubmit={verify}>
          <div role="status" style={s('display: flex; align-items: flex-start; gap: 12px; border: 1px solid #cfe0d5; background: #e5f0e9; border-radius: 14px; padding: 16px 18px; margin-bottom: 24px')}>
            <CheckIcon style={s('flex: none; margin-top: 2px')} />
            <span style={s('font-size: 14.5px; line-height: 1.6; color: #14202b')}>
              {t.rich(resent ? 'signIn.codeResent' : 'signIn.codeSent', { email: email.trim(), bdi: (c) => <bdi dir="ltr">{c}</bdi> })}
            </span>
          </div>
          {banner}
          <div style={s('margin-bottom: 24px')}>
            <label htmlFor="si-code" style={s(AUTH_LABEL)}>{t('signIn.code')}</label>
            <input
              id="si-code"
              name="code"
              dir="ltr"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={10}
              autoFocus
              value={code}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setBadCode(false); setNotice(null); }}
              placeholder={t('signIn.codePlaceholder')}
              aria-invalid={badCode ? true : undefined}
              aria-describedby={badCode ? 'si-code-note' : undefined}
              style={s(`${AUTH_INPUT}; letter-spacing: 0.3em; font-variant-numeric: tabular-nums`)}
            />
            {badCode && (
              <span id="si-code-note" role="alert" style={s('display: block; font-size: 13px; color: #a3462f; margin-top: 8px; line-height: 1.5')}>
                {t('signIn.badCode')}
              </span>
            )}
          </div>
          <button type="submit" className="btn" disabled={verifyDisabled} aria-busy={busy} style={s(`${AUTH_BUTTON}; opacity: ${codeOk ? (busy ? 0.6 : 1) : 0.35}; pointer-events: ${verifyDisabled ? 'none' : 'auto'}`)}>
            {t('signIn.submit')}
          </button>
          <div style={s('margin-top: 22px; padding-top: 20px; border-top: 1px solid #ece6dc; display: flex; flex-wrap: wrap; gap: 18px; align-items: baseline')}>
            <button type="button" disabled={busy} onClick={() => void resend()} {...x(BACK_LINK, { hover: 'color: #a07a3c' })}>
              {t('signIn.resend')}
            </button>
            <button type="button" onClick={() => { setMode('form'); setCode(''); setBadCode(false); setNotice(null); }} {...x(BACK_LINK, { hover: 'color: #a07a3c' })}>
              {t('signIn.changeEmail')}
            </button>
          </div>
          <p style={s('font-size: 13px; line-height: 1.6; color: #736d64; margin: 16px 0 0')}>{t('signIn.codeHelp')}</p>
        </form>
      )}
    </AuthShell>
  );
}
