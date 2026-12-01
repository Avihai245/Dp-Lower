'use client';
import { useTranslations } from 'next-intl';
import { IconMail } from '../ui/icons';
import { richTags } from './shared';

/**
 * The strip at the top of the dashboard: who is signed in and where updates are sent. Sign-in is by an emailed code,
 * so there is no password to set. The tour's last step points at it.
 */
export function MailLine({ email, passwordSet, submitted }: { email: string; passwordSet: boolean; submitted: boolean }) {
  const t = useTranslations('portal.mail');
  const key = passwordSet ? (submitted ? 'submittedPasswordSet' : 'passwordSet') : submitted ? 'submitted' : 'signedInFrom';
  return (
    <div data-tour="account" className="ui-note ui-mailline">
      <span className="ui-icon-chip" aria-hidden="true">
        <IconMail size={16} />
      </span>
      <span className="ui-mailline-text">{t.rich(key, { email, ...richTags })}</span>
    </div>
  );
}
