'use client';

import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { addInterviewQuestion } from '@/lib/api/tracker';
import { useTranslations } from '@/lib/i18n';

interface InterviewQuestionsFieldProps {
  applicationId: string;
  questions: string[];
  onSaved: (questions: string[]) => void;
}

export function InterviewQuestionsField({
  applicationId,
  questions,
  onSaved,
}: InterviewQuestionsFieldProps) {
  const { t } = useTranslations();
  const inputId = useId();
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = async () => {
    const question = draft.trim();
    if (!question || saving) return;

    setSaving(true);
    setFailed(false);
    try {
      const updated = await addInterviewQuestion(applicationId, question);
      setDraft('');
      onSaved(updated.interview_questions);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      {questions.length > 0 && (
        <ul
          aria-label={t('tracker.interviewQuestions.title')}
          className="list-disc space-y-1 ps-4 text-sm"
        >
          {questions.map((question, index) => (
            <li key={index} className="whitespace-pre-wrap break-words">
              {question}
            </li>
          ))}
        </ul>
      )}
      <Label htmlFor={inputId}>{t('tracker.interviewQuestions.label')}</Label>
      <Textarea
        id={inputId}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.stopPropagation();
        }}
        rows={3}
        disabled={saving}
      />
      {failed && <Alert tone="error">{t('tracker.interviewQuestions.saveFailed')}</Alert>}
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={saving || !draft.trim()}
          onClick={save}
        >
          {saving ? t('common.saving') : t('tracker.interviewQuestions.add')}
        </Button>
      </div>
    </div>
  );
}
