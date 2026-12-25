'use client';

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useTranslations } from '@/lib/i18n';
import type { Application } from '@/lib/api/tracker';

interface InterviewQuestionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applications: Application[];
}

export function InterviewQuestionsDialog({
  open,
  onOpenChange,
  applications,
}: InterviewQuestionsDialogProps) {
  const { t } = useTranslations();
  const entries = applications.flatMap((application) =>
    application.interview_questions.map((question, index) => ({
      key: `${application.application_id}:${index}`,
      question,
      company: application.company?.trim() || t('tracker.card.companyUnknown'),
      role: application.role?.trim(),
    }))
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{t('tracker.interviewQuestions.title')}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {entries.length ? (
            <ul className="divide-y divide-ink">
              {entries.map(({ key, question, company, role }) => (
                <li key={key} className="space-y-1 py-3">
                  <p className="break-words text-sm font-medium text-ink">
                    {company}
                    {role && <span className="text-ink-soft"> · {role}</span>}
                  </p>
                  <p className="whitespace-pre-wrap break-words text-sm">{question}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-sm text-steel">{t('tracker.interviewQuestions.empty')}</p>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
