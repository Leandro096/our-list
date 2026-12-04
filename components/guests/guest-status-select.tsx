'use client';

import { useState, useTransition } from 'react';

import { toast } from '@/hooks';
import { updateGuestAction } from '@/app/dashboard/guests/actions';

import {
  Select,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui/select';

import { useTranslation } from '@/locales/i18n-provider';

const STATUSES = ['pending', 'confirmed', 'tentative', 'declined'] as const;
type Status = (typeof STATUSES)[number];

interface GuestStatusSelectProps {
  guestId: string;
  status: string;
  onChange?: (status: string) => void;
  className?: string;
}

/** Lets the couple set a guest's RSVP status by hand, e.g. after they answered by phone. */
export function GuestStatusSelect({
  guestId,
  status,
  onChange,
  className,
}: GuestStatusSelectProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState(status);
  const [pending, startTransition] = useTransition();

  const change = (next: string) => {
    const previous = value;
    setValue(next);
    startTransition(async () => {
      try {
        await updateGuestAction(guestId, { status: next as Status });
        onChange?.(next);
        toast({ title: t('guests.statusUpdated') });
      } catch {
        setValue(previous);
        toast({ title: t('guests.statusUpdateFailed'), variant: 'destructive' });
      }
    });
  };

  return (
    <Select value={value} onValueChange={change} disabled={pending}>
      <SelectTrigger
        className={className ?? 'h-8 w-36 text-xs'}
        aria-label={t('guests.changeStatus')}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {t(`guests.statuses.${s}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
