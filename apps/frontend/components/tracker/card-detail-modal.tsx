'use client';

import React, { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SpinnerGap } from '@/components/ui/icons/spinner-gap';
import { PencilSimple } from '@/components/ui/icons/pencil-simple';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { InterviewQuestionsField } from './interview-questions-field';
import { FollowUpPanel } from '@/components/tracker/follow-up-panel';
import { useTranslations } from '@/lib/i18n';
import { formatDate } from '@/lib/format-date';
import { ApiError } from '@/lib/api/client';
import { getApplicationDetail, updateApplication, type ApplicationDetail } from '@/lib/api/tracker';

interface CardDetailModalProps {
  applicationId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void;
}

function toLocalDateTime(timestamp: string): string {
  // A datetime-local field expects the device's clock time without an offset.
  const date = new Date(timestamp);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function InterviewTimeField({
  application,
  onUpdated,
}: {
  application: ApplicationDetail;
  onUpdated: () => void;
}) {
  const { t } = useTranslations();
  const inputId = useId();
  const [saved, setSaved] = useState(() =>
    application.interview_at ? toLocalDateTime(application.interview_at) : ''
  );
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'invalid' | 'failed' | 'statusChanged' | null>(null);

  const save = async (value: string | null) => {
    setError(null);
    const date = value === null ? null : new Date(value);
    // A local time skipped during a clock change can otherwise be silently shifted.
    if (date && (Number.isNaN(date.getTime()) || toLocalDateTime(date.toISOString()) !== value)) {
      setError('invalid');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateApplication(application.application_id, {
        interview_at: date?.toISOString() ?? null,
      });
      const next = updated.interview_at ? toLocalDateTime(updated.interview_at) : '';
      setSaved(next);
      setDraft(next);
      onUpdated();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? 'statusChanged' : 'failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="space-y-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft && draft !== saved && !saving) void save(draft);
      }}
    >
      <Label htmlFor={inputId}>{t('tracker.interviewTime.label')}</Label>
      <Input
        id={inputId}
        type="datetime-local"
        value={draft}
        disabled={saving}
        aria-invalid={error === 'invalid' || undefined}
        aria-describedby={error === 'invalid' ? `${inputId}-error` : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
      />
      {error && (
        <Alert id={`${inputId}-error`} tone="error">
          {t(`tracker.interviewTime.${error}`)}
        </Alert>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {saved && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => void save(null)}
          >
            {t('tracker.interviewTime.clear')}
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={saving || !draft || draft === saved}
        >
          {t(saving ? 'common.saving' : 'tracker.interviewTime.save')}
        </Button>
      </div>
    </form>
  );
}

export function CardDetailModal({
  applicationId,
  open,
  onOpenChange,
  onUpdated,
}: CardDetailModalProps) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !applicationId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getApplicationDetail(applicationId)
      .then((data) => {
        if (cancelled) return;
        setDetail(data);
        setNotes(data.notes ?? '');
        setNotesError(null);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, applicationId]);

  // Keep textarea Enter from bubbling to dialog/global handlers.
  const handleNotesKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') e.stopPropagation();
  };

  const handleSaveNotes = async () => {
    if (!applicationId) return;
    setSavingNotes(true);
    setNotesError(null);
    try {
      await updateApplication(applicationId, { notes });
      onUpdated();
    } catch {
      // Show a generic message — never echo raw backend error text inline,
      // which could contain sensitive values.
      setNotesError(t('common.error'));
    } finally {
      setSavingNotes(false);
    }
  };

  const resumeAvailable = Boolean(detail?.resume);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{detail?.company || t('tracker.card.companyUnknown')}</DialogTitle>
          <DialogDescription>{detail?.role || t('tracker.card.roleUnknown')}</DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {loading ? (
            <div role="status" className="py-8">
              <SpinnerGap aria-hidden="true" className="size-5 animate-spin text-steel" />
              <span className="sr-only">{t('common.loading')}</span>
            </div>
          ) : detail ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 font-mono text-xs uppercase text-ink-soft">
                <StatusIndicator tone="neutral">
                  {t(`tracker.columns.${detail.status}`)}
                </StatusIndicator>
                {detail.applied_at && (
                  <span className="tabular-nums">
                    {formatDate(detail.applied_at, locale, { month: 'short', year: 'numeric' })}
                  </span>
                )}
              </div>

              {detail.status === 'interview' && (
                <InterviewTimeField
                  key={detail.application_id}
                  application={detail}
                  onUpdated={onUpdated}
                />
              )}

              <div className="space-y-1">
                <Label>{t('tracker.modal.jobDescription')}</Label>
                <div className="max-h-48 overflow-y-auto whitespace-pre-wrap border border-ink bg-canvas p-3 text-sm">
                  {detail.job_content || t('tracker.modal.noJobDescription')}
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="card-notes">{t('tracker.modal.notes')}</Label>
                <Textarea
                  id="card-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onKeyDown={handleNotesKeyDown}
                  placeholder={t('tracker.modal.notesPlaceholder')}
                  rows={3}
                />
                {notesError && <Alert tone="error">{notesError}</Alert>}
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSaveNotes}
                    disabled={savingNotes}
                  >
                    {savingNotes ? (
                      <>
                        <SpinnerGap aria-hidden="true" className="animate-spin" />
                        {t('common.saving')}
                      </>
                    ) : (
                      t('tracker.modal.saveNotes')
                    )}
                  </Button>
                </div>
              </div>

              <InterviewQuestionsField
                key={`questions-${detail.application_id}`}
                applicationId={detail.application_id}
                questions={detail.interview_questions}
                onSaved={(questions) => {
                  const savedId = detail.application_id;
                  setDetail((current) =>
                    current?.application_id === savedId
                      ? { ...current, interview_questions: questions }
                      : current
                  );
                  onUpdated();
                }}
              />

              {(detail.status === 'applied' || detail.status === 'no_response') && (
                <FollowUpPanel
                  key={`follow-up-${detail.application_id}`}
                  application={detail}
                  onMoved={() => {
                    // The modal may show another card by the time the move finishes.
                    const movedId = detail.application_id;
                    setDetail((current) =>
                      current?.application_id === movedId
                        ? { ...current, status: 'no_response' }
                        : current
                    );
                    onUpdated();
                  }}
                />
              )}

              {!resumeAvailable && (
                <Alert tone="warning">{t('tracker.modal.resumeUnavailable')}</Alert>
              )}
            </div>
          ) : (
            <p className="py-6 font-mono text-sm text-steel">{t('tracker.modal.loadFailed')}</p>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => {
              if (detail?.resume_id) router.push(`/builder?id=${detail.resume_id}`);
            }}
            disabled={!resumeAvailable}
          >
            <PencilSimple aria-hidden="true" />
            {t('tracker.modal.editResume')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
