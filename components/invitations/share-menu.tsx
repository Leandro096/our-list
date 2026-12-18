'use client';

import { useState, useEffect } from 'react';
import { Copy, Check, ChevronDown, MessageCircle } from 'lucide-react';

import { buildWhatsappUrl, buildInvitationUrl, renderInvitationMessage } from '@/lib/invitation';
import {
  joinNames,
  MESSAGE_OPTIONS,
  REMINDER_OPTIONS,
  INVITATION_OPTIONS,
} from '@/lib/invitation-messages';

import { toast } from '@/hooks';
import { markInvitationSentAction } from '@/app/dashboard/invitations/actions';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

import { useTranslation } from '@/locales/i18n-provider';

import { useMessageTemplates } from './use-message-templates';

export interface ShareGuest {
  id: string;
  first_name: string;
  phone: string | null;
  short_code: string;
  invitation_sent_at: string | null;
  pass_sent_at?: string | null;
  /** First names of the other people covered by this invitation (family, plus one). */
  members?: string[];
}

interface ShareMenuProps {
  guest: ShareGuest;
  /** `icon` is a compact button for table rows; `split` sends the default message in one click. */
  variant?: 'icon' | 'split';
  /**
   * `invitation` sends the final invitation (entry pass) to a confirmed guest.
   * `reminder` nudges a guest who has the save the date but has not answered; it is not tracked.
   */
  kind?: 'save_the_date' | 'invitation' | 'reminder';
  onSentChange?: (sentAt: string | null) => void;
}

/** Sends a guest their personal save-the-date link on WhatsApp, with a choice of messages. */
export function ShareMenu({
  guest,
  variant = 'icon',
  kind = 'save_the_date',
  onSentChange,
}: ShareMenuProps) {
  const { t } = useTranslation();
  const templates = useMessageTemplates();
  const [origin, setOrigin] = useState('');
  const isInvitation = kind === 'invitation';
  const isReminder = kind === 'reminder';
  const isFixedText = isInvitation || isReminder;
  const fixedOptions = isReminder ? REMINDER_OPTIONS : INVITATION_OPTIONS;
  const initialSentAt = isInvitation ? (guest.pass_sent_at ?? null) : guest.invitation_sent_at;
  const [sentAt, setSentAt] = useState(initialSentAt);
  const [copied, setCopied] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => setSentAt(initialSentAt), [initialSentAt]);

  const link = origin ? buildInvitationUrl(origin, guest.short_code) : '';
  const options = isFixedText ? fixedOptions : MESSAGE_OPTIONS;
  const defaultId = isFixedText ? fixedOptions[0].id : templates.defaultId;
  const hasPhone = buildWhatsappUrl(guest.phone, '') !== null;

  const messageFor = (optionId: string) => {
    const members = guest.members ?? [];
    if (isFixedText) {
      const found = fixedOptions.find((o) => o.id === optionId) ?? fixedOptions[0];
      const body = members.length > 0 ? found.bodyPlural : found.body;
      return renderInvitationMessage(
        body,
        joinNames([guest.first_name, ...members], found.lang),
        link,
        found.lang
      );
    }
    const option = templates.getOption(optionId, members.length > 0);
    const names = joinNames([guest.first_name, ...members], option.lang);
    return renderInvitationMessage(option.body, names, link, option.lang);
  };

  const markSent = async () => {
    if (isReminder) return;
    const res = await markInvitationSentAction(guest.id, true, kind);
    if (res.ok) {
      setSentAt(res.sentAt);
      onSentChange?.(res.sentAt);
    }
  };

  const copyText = async (text: string, notice: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      toast({ title: notice });
      return true;
    } catch {
      toast({ title: t('invitations.errors.copyFailed'), variant: 'destructive' });
      return false;
    }
  };

  const share = (optionId: string) => {
    if (!link) return;
    const message = messageFor(optionId);
    const url = buildWhatsappUrl(guest.phone, message);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      void markSent();
    } else {
      // No phone: the message is copied to be pasted elsewhere, which counts as sent.
      void copyText(message, t('invitations.actions.messageCopied')).then((ok) => {
        if (ok) void markSent();
      });
    }
  };

  const menu = (
    <DropdownMenuContent align="end" className="w-72">
      <DropdownMenuLabel className="font-normal text-muted-foreground">
        {hasPhone
          ? t('invitations.actions.pickMessage')
          : t('invitations.actions.pickMessageNoPhone')}
      </DropdownMenuLabel>
      {options.map((option) => (
        <DropdownMenuItem key={option.id} onSelect={() => share(option.id)}>
          <span className="flex-1">{t(`invitations.messages.${option.labelKey}`)}</span>
          {option.id === defaultId && (
            <Check
              className="ml-2 h-4 w-4 text-primary"
              aria-label={t('invitations.actions.default')}
            />
          )}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem
        onSelect={() => link && copyText(link, t('invitations.actions.linkCopied'))}
      >
        <Copy className="mr-2 h-4 w-4" />
        {t('invitations.actions.copyLink')}
      </DropdownMenuItem>
    </DropdownMenuContent>
  );

  if (variant === 'icon') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative h-8 w-8"
            title={t(
              isInvitation
                ? 'invitations.delivery.send'
                : isReminder
                  ? 'invitations.delivery.remind'
                  : 'invitations.actions.share'
            )}
          >
            <MessageCircle className="h-4 w-4" />
            {sentAt && (
              <span
                className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary ring-2 ring-background"
                aria-hidden
              />
            )}
            <span className="sr-only">
              {t('invitations.actions.share')}
              {sentAt ? ` (${t('invitations.sentShort')})` : ''}
            </span>
          </Button>
        </DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
    );
  }

  return (
    <div className="inline-flex">
      <Button
        size="sm"
        variant={sentAt ? 'outline' : 'default'}
        className="rounded-r-none"
        onClick={() => share(defaultId)}
        disabled={!link}
      >
        {hasPhone ? (
          <MessageCircle className="mr-1.5 h-4 w-4" />
        ) : (
          <Copy className="mr-1.5 h-4 w-4" />
        )}
        {hasPhone
          ? sentAt
            ? t(isInvitation ? 'invitations.delivery.resend' : 'invitations.actions.resend')
            : t(
                isInvitation
                  ? 'invitations.delivery.send'
                  : isReminder
                    ? 'invitations.delivery.remind'
                    : 'invitations.actions.whatsapp'
              )
          : t('invitations.actions.copyMessage')}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant={sentAt ? 'outline' : 'default'}
            className="rounded-l-none border-l border-l-background/30 px-2"
            aria-label={t('invitations.actions.pickMessage')}
          >
            {copied ? <Check className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </DropdownMenuTrigger>
        {menu}
      </DropdownMenu>
    </div>
  );
}
