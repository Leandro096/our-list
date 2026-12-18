'use client';

import { useMemo, useState, useTransition } from 'react';
import { Check, Undo2, Search, RotateCcw } from 'lucide-react';

import { cn } from '@/lib/utils';
import { formatPhone } from '@/lib/phone';
import { joinNames, MESSAGE_OPTIONS } from '@/lib/invitation-messages';
import { buildInvitationUrl, renderInvitationMessage } from '@/lib/invitation';

import { toast } from '@/hooks';
import { markInvitationSentAction } from '@/app/dashboard/invitations/actions';

import { GuestStatusSelect } from '@/components/guests/guest-status-select';
import {
  Input,
  Button,
  Select,
  Textarea,
  SelectItem,
  SelectValue,
  SelectContent,
  SelectTrigger,
} from '@/components/ui';

import { useTranslation } from '@/locales/i18n-provider';

import { ShareMenu } from './share-menu';
import { DeliveryStatus } from './delivery-status';
import { useMessageTemplates } from './use-message-templates';

export interface InvitationRow {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  members: string[];
  short_code: string;
  invitation_sent_at: string | null;
  pass_sent_at: string | null;
  status: string;
  family: number;
}

const FILTERS = ['all', 'none', 'saveTheDate', 'invitation', 'both'] as const;
type Filter = (typeof FILTERS)[number];

/** Which of the two sends a guest has received. */
function deliveryOf(row: InvitationRow): Exclude<Filter, 'all'> {
  if (row.invitation_sent_at) return row.pass_sent_at ? 'both' : 'saveTheDate';
  return row.pass_sent_at ? 'invitation' : 'none';
}

export function InvitationsManager({
  guests,
  siteUrl,
}: {
  guests: InvitationRow[];
  siteUrl: string;
}) {
  const { t } = useTranslation();
  const templates = useMessageTemplates();
  const [rows, setRows] = useState(guests);
  const [filter, setFilter] = useState<Filter>('none');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const [plural, setPlural] = useState(false);
  const [, startTransition] = useTransition();

  const current = templates.getOption(templates.defaultId, plural);
  const sample = rows[0];
  const sampleNames = joinNames(
    [sample?.first_name ?? 'María', ...(plural ? [t('invitations.message.sampleMember')] : [])],
    current.lang
  );
  const preview = renderInvitationMessage(
    current.body,
    sampleNames,
    buildInvitationUrl(siteUrl, sample?.short_code ?? 'abc234'),
    current.lang
  );

  const sentCount = rows.filter((r) => r.invitation_sent_at).length;
  const pct = rows.length === 0 ? 0 : Math.round((sentCount / rows.length) * 100);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== 'all' && deliveryOf(r) !== filter) return false;
      if (!q) return true;
      return `${r.first_name} ${r.last_name}`.toLowerCase().includes(q);
    });
  }, [rows, filter, query]);

  const setSent = (id: string, sentAt: string | null) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, invitation_sent_at: sentAt } : r)));

  const setPassSent = (id: string, passSentAt: string | null) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, pass_sent_at: passSentAt } : r)));

  const toggleInvitation = (row: InvitationRow) => {
    const previous = row.pass_sent_at;
    setPassSent(row.id, previous ? null : new Date().toISOString());
    startTransition(async () => {
      const res = await markInvitationSentAction(row.id, !previous, 'invitation');
      if (!res.ok) {
        setPassSent(row.id, previous);
        toast({
          title: t('invitations.errors.saveFailed'),
          description: t('invitations.errors.saveFailedHint'),
          variant: 'destructive',
        });
      }
    });
  };

  const undoSent = (row: InvitationRow) => {
    const previous = row.invitation_sent_at;
    setSent(row.id, null);
    startTransition(async () => {
      const res = await markInvitationSentAction(row.id, false);
      if (!res.ok) {
        setSent(row.id, previous);
        toast({
          title: t('invitations.errors.saveFailed'),
          description: t('invitations.errors.saveFailedHint'),
          variant: 'destructive',
        });
      }
    });
  };

  const filters = FILTERS.map((id) => ({
    id,
    count: id === 'all' ? rows.length : rows.filter((r) => deliveryOf(r) === id).length,
  }));

  return (
    <div className="space-y-5">
      <section aria-label={t('invitations.progress.label')} className="space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-serif text-3xl">
            {t('invitations.progress.summary', { sent: sentCount, total: rows.length })}
          </p>
          <span className="text-sm tabular-nums text-muted-foreground">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={sentCount}
          aria-valuemin={0}
          aria-valuemax={rows.length}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-gold transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      <section className="space-y-3 rounded-lg border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-sm font-medium">{t('invitations.message.title')}</h2>
            <p className="text-xs text-muted-foreground">{t('invitations.message.help')}</p>
          </div>
          <Select value={templates.defaultId} onValueChange={templates.setDefaultId}>
            <SelectTrigger className="w-full sm:w-72" aria-label={t('invitations.message.title')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MESSAGE_OPTIONS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {t(`invitations.messages.${option.labelKey}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div role="tablist" className="inline-flex gap-5 border-b border-border">
          {[false, true].map((isPlural) => (
            <button
              key={String(isPlural)}
              role="tab"
              aria-selected={plural === isPlural}
              onClick={() => setPlural(isPlural)}
              className={cn(
                'relative -mb-px border-b-2 border-transparent px-0.5 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                plural === isPlural
                  ? 'border-gold font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t(isPlural ? 'invitations.message.several' : 'invitations.message.single')}
            </button>
          ))}
        </div>

        {editing ? (
          <div className="space-y-2">
            <Textarea
              value={current.body}
              onChange={(e) => templates.setBody(current.id, plural, e.target.value)}
              rows={12}
              aria-label={t('invitations.message.title')}
            />
            <p className="text-xs text-muted-foreground">{t('invitations.message.hint')}</p>
          </div>
        ) : (
          <p className="whitespace-pre-line rounded-md bg-muted/60 p-3 text-sm leading-relaxed">
            {preview}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing((v) => !v)}>
            {editing ? t('invitations.message.done') : t('invitations.message.edit')}
          </Button>
          {templates.isEdited(current.id, plural) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => templates.resetBody(current.id, plural)}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              {t('invitations.message.reset')}
            </Button>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-3">
        <div role="tablist" className="flex flex-wrap gap-x-5 border-b border-border">
          {filters.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'relative -mb-px border-b-2 border-transparent px-0.5 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                filter === f.id
                  ? 'border-gold font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t(`invitations.filters.${f.id}`)}
              <span className="ml-1.5 tabular-nums text-muted-foreground">{f.count}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('invitations.search')}
            className="pl-9"
            aria-label={t('invitations.search')}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-lg border border-dashed py-12 text-center text-muted-foreground">
          {filter === 'none' && !query
            ? t('invitations.empty.allSent')
            : t('invitations.empty.none')}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {visible.map((row) => {
            const sent = row.invitation_sent_at;
            return (
              <li
                key={row.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-x-2 font-medium">
                    {row.first_name} {row.last_name}
                    {row.family > 0 && (
                      <span className="text-sm font-normal text-muted-foreground">
                        {t('invitations.family', { count: row.family })}
                      </span>
                    )}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {formatPhone(row.phone) || row.phone || t('invitations.noPhone')}
                  </p>
                  <DeliveryStatus
                    saveTheDateSentAt={row.invitation_sent_at}
                    invitationSentAt={row.pass_sent_at}
                    confirmed={row.status === 'confirmed'}
                    className="pt-0.5"
                  />
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {row.status === 'confirmed' && (
                    <Button variant="outline" size="sm" onClick={() => toggleInvitation(row)}>
                      {row.pass_sent_at ? (
                        <Undo2 className="mr-1.5 h-3.5 w-3.5" />
                      ) : (
                        <Check className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      {row.pass_sent_at
                        ? t('invitations.delivery.undoInvitation')
                        : t('invitations.delivery.markInvitation')}
                    </Button>
                  )}
                  {sent && (
                    <Button variant="ghost" size="sm" onClick={() => undoSent(row)}>
                      <Undo2 className="mr-1.5 h-3.5 w-3.5" />
                      {t('invitations.delivery.undoSaveTheDate')}
                    </Button>
                  )}
                  <GuestStatusSelect
                    guestId={row.id}
                    status={row.status}
                    onChange={(status) =>
                      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status } : r)))
                    }
                  />
                  {sent && row.status === 'pending' && (
                    <ShareMenu guest={row} variant="split" kind="reminder" />
                  )}
                  {row.status === 'confirmed' && (
                    <ShareMenu
                      guest={row}
                      variant="split"
                      kind="invitation"
                      onSentChange={(passSentAt) => setPassSent(row.id, passSentAt)}
                    />
                  )}
                  <ShareMenu
                    guest={row}
                    variant="split"
                    onSentChange={(sentAt) => setSent(row.id, sentAt)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
