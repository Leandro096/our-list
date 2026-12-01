'use client';

import { useMemo } from 'react';
import { Check, Clock } from 'lucide-react';

import { cn } from '@/lib/utils';

import { useLocale, useTranslation } from '@/locales/i18n-provider';

interface DeliveryStatusProps {
  saveTheDateSentAt: string | null;
  invitationSentAt: string | null;
  /** The final invitation only applies once the guest has confirmed. */
  confirmed: boolean;
  className?: string;
}

function Chip({ label, sentAt, hint }: { label: string; sentAt: string | null; hint: string }) {
  const Icon = sentAt ? Check : Clock;
  return (
    <span
      title={hint}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs',
        sentAt ? 'border-sage/40 bg-sage/10 text-foreground' : 'border-dashed text-muted-foreground'
      )}
    >
      <Icon className={cn('h-3 w-3', sentAt && 'text-sage')} aria-hidden />
      {label}
      <span className="sr-only">: {hint}</span>
    </span>
  );
}

/** Shows at a glance who got the save the date and, for confirmed guests, who got the invitation. */
export function DeliveryStatus({
  saveTheDateSentAt,
  invitationSentAt,
  confirmed,
  className,
}: DeliveryStatusProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const formatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'es' ? 'es-DO' : 'en-US', {
        day: 'numeric',
        month: 'short',
      }),
    [locale]
  );
  const hint = (sentAt: string | null) =>
    sentAt
      ? t('invitations.delivery.sent', { date: formatter.format(new Date(sentAt)) })
      : t('invitations.delivery.pending');

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      <Chip
        label={t('invitations.delivery.saveTheDate')}
        sentAt={saveTheDateSentAt}
        hint={hint(saveTheDateSentAt)}
      />
      {confirmed && (
        <Chip
          label={t('invitations.delivery.invitation')}
          sentAt={invitationSentAt}
          hint={hint(invitationSentAt)}
        />
      )}
    </div>
  );
}
