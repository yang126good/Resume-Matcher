import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CardDetailModal } from '@/components/tracker/card-detail-modal';
import { ManualAddApplicationDialog } from '@/components/tracker/manual-add-application-dialog';
import { ApiError } from '@/lib/api/client';
import {
  addInterviewQuestion,
  createApplication,
  getApplicationDetail,
  updateApplication,
  type ApplicationDetail,
} from '@/lib/api/tracker';
import type { ResumeListItem } from '@/lib/api/resume';

vi.mock('@/lib/i18n', () => ({
  useTranslations: () => ({ t: (key: string) => key, locale: 'de' }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/lib/api/tracker', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/tracker')>()),
  getApplicationDetail: vi.fn(),
  addInterviewQuestion: vi.fn(),
  createApplication: vi.fn(),
  updateApplication: vi.fn(),
}));

const resume: ResumeListItem = {
  resume_id: 'r1',
  filename: 'cv.pdf',
  is_master: true,
  parent_id: null,
  processing_status: 'ready',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  title: 'Main CV',
};
vi.mock('@/lib/api/resume', () => ({ fetchResumeList: vi.fn(async () => [resume]) }));

const detail: ApplicationDetail = {
  application_id: 'a1',
  job_id: 'j1',
  resume_id: 'r2',
  master_resume_id: null,
  status: 'interview',
  company: 'ACME',
  role: 'Engineer',
  applied_at: '2026-03-15T00:00:00Z',
  interview_at: null,
  notes: null,
  interview_questions: [],
  position: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  job_content: 'Build things.',
  resume: null,
};

/** The resume select shows the first master once the list has loaded. */
const resumesLoaded = () =>
  waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'tracker.manualAdd.resume' })).toHaveTextContent(
      'Main CV'
    )
  );

describe('ManualAddApplicationDialog', () => {
  it('names each select by its own label and shows its value', async () => {
    render(<ManualAddApplicationDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />);

    await resumesLoaded();
    expect(screen.getByRole('combobox', { name: 'tracker.manualAdd.status' })).toHaveTextContent(
      'tracker.columns.applied'
    );
  });

  it('opens on the stage of the column whose Add was pressed', async () => {
    render(
      <ManualAddApplicationDialog
        open
        onOpenChange={vi.fn()}
        onCreated={vi.fn()}
        initialStatus="interview"
      />
    );

    expect(
      await screen.findByRole('combobox', { name: 'tracker.manualAdd.status' })
    ).toHaveTextContent('tracker.columns.interview');
  });
});

describe('ManualAddApplicationDialog feedback', () => {
  it('ties the validation error to the job description field', async () => {
    render(<ManualAddApplicationDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />);
    await resumesLoaded();
    const field = screen.getByRole('textbox', { name: 'tracker.manualAdd.jobDescription' });
    expect(field).not.toHaveAttribute('aria-invalid', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'tracker.manualAdd.submit' }));

    expect(screen.getByRole('alert')).toHaveTextContent('tracker.manualAdd.validation');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('tracker.manualAdd.validation');
  });

  it('does not tie an unrelated failure to the job description field', async () => {
    vi.mocked(createApplication).mockRejectedValue(new Error('offline'));
    render(<ManualAddApplicationDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />);
    await resumesLoaded();
    const field = screen.getByRole('textbox', { name: 'tracker.manualAdd.jobDescription' });
    fireEvent.change(field, { target: { value: 'Build things.' } });

    fireEvent.click(screen.getByRole('button', { name: 'tracker.manualAdd.submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('tracker.manualAdd.failed');
    expect(field).not.toHaveAttribute('aria-invalid', 'true');
    expect(field).not.toHaveAttribute('aria-describedby');
  });

  it('keeps the submit button named while it is saving', async () => {
    vi.mocked(createApplication).mockReturnValue(new Promise(() => {}));
    render(<ManualAddApplicationDialog open onOpenChange={vi.fn()} onCreated={vi.fn()} />);
    await resumesLoaded();
    fireEvent.change(screen.getByRole('textbox', { name: 'tracker.manualAdd.jobDescription' }), {
      target: { value: 'Build things.' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'tracker.manualAdd.submit' }));

    expect(await screen.findByRole('button', { name: 'common.saving' })).toBeDisabled();
  });
});

describe('CardDetailModal', () => {
  it('keeps a failed question draft and shows the saved question after retry', async () => {
    const question = 'How would you test this?';
    vi.mocked(getApplicationDetail).mockResolvedValue({ ...detail, status: 'rejected' });
    vi.mocked(addInterviewQuestion)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ...detail, status: 'rejected', interview_questions: [question] });
    const onUpdated = vi.fn();
    render(
      <CardDetailModal applicationId="a1" open onOpenChange={vi.fn()} onUpdated={onUpdated} />
    );

    const field = await screen.findByRole('textbox', { name: 'tracker.interviewQuestions.label' });
    const button = screen.getByRole('button', { name: 'tracker.interviewQuestions.add' });
    fireEvent.change(field, { target: { value: '  ' } });
    expect(button).toBeDisabled();
    fireEvent.change(field, { target: { value: `  ${question}  ` } });
    fireEvent.click(button);

    expect(await screen.findByText('tracker.interviewQuestions.saveFailed')).toBeInTheDocument();
    expect(field).toHaveValue(`  ${question}  `);
    expect(onUpdated).not.toHaveBeenCalled();
    fireEvent.click(button);

    expect(await screen.findByText(question)).toBeInTheDocument();
    expect(addInterviewQuestion).toHaveBeenNthCalledWith(2, 'a1', question);
    expect(field).toHaveValue('');
    expect(onUpdated).toHaveBeenCalledOnce();
  });

  it('announces loading instead of showing a silent spinner', () => {
    vi.mocked(getApplicationDetail).mockReturnValue(new Promise(() => {}));
    render(<CardDetailModal applicationId="a1" open onOpenChange={vi.fn()} onUpdated={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent('common.loading');
  });

  it('keeps the save-notes button named while it is saving', async () => {
    vi.mocked(getApplicationDetail).mockResolvedValue(detail);
    vi.mocked(updateApplication).mockReturnValue(new Promise(() => {}));
    render(<CardDetailModal applicationId="a1" open onOpenChange={vi.fn()} onUpdated={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'tracker.modal.saveNotes' }));

    expect(await screen.findByRole('button', { name: 'common.saving' })).toBeDisabled();
  });

  it('shows the stage, a UI-locale date and a missing-resume warning', async () => {
    vi.mocked(getApplicationDetail).mockResolvedValue(detail);
    render(<CardDetailModal applicationId="a1" open onOpenChange={vi.fn()} onUpdated={vi.fn()} />);

    expect(await screen.findByText('tracker.columns.interview')).toBeInTheDocument();
    const expected = new Intl.DateTimeFormat('de', { month: 'short', year: 'numeric' }).format(
      new Date(detail.applied_at as string)
    );
    expect(screen.getByText(expected)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('tracker.modal.resumeUnavailable');
  });

  it('saves the local interview time in UTC and lets the user clear it', async () => {
    const interviewAt = new Date(2027, 0, 5, 0, 15).toISOString();
    vi.mocked(getApplicationDetail).mockResolvedValue(detail);
    vi.mocked(updateApplication)
      .mockResolvedValueOnce({ ...detail, interview_at: interviewAt })
      .mockResolvedValueOnce(detail);
    const onUpdated = vi.fn();
    render(
      <CardDetailModal applicationId="a1" open onOpenChange={vi.fn()} onUpdated={onUpdated} />
    );

    const field = await screen.findByLabelText('tracker.interviewTime.label');
    fireEvent.change(field, { target: { value: '2027-01-05T00:15' } });
    fireEvent.click(screen.getByRole('button', { name: 'tracker.interviewTime.save' }));
    expect(updateApplication).toHaveBeenLastCalledWith('a1', { interview_at: interviewAt });

    fireEvent.click(await screen.findByRole('button', { name: 'tracker.interviewTime.clear' }));
    expect(updateApplication).toHaveBeenLastCalledWith('a1', { interview_at: null });
    await waitFor(() => expect(field).toHaveValue(''));
    expect(onUpdated).toHaveBeenCalledTimes(2);
  });

  it('keeps a failed draft and explains a stale status on retry', async () => {
    vi.mocked(getApplicationDetail).mockResolvedValue({
      ...detail,
      interview_at: new Date(2027, 0, 4, 23, 45).toISOString(),
    });
    vi.mocked(updateApplication)
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new ApiError('status changed', 409));
    const onUpdated = vi.fn();
    render(
      <CardDetailModal applicationId="a1" open onOpenChange={vi.fn()} onUpdated={onUpdated} />
    );

    const field = await screen.findByLabelText('tracker.interviewTime.label');
    expect(field).toHaveValue('2027-01-04T23:45');
    fireEvent.change(field, { target: { value: '2027-01-05T00:15' } });
    const save = screen.getByRole('button', { name: 'tracker.interviewTime.save' });
    fireEvent.click(save);
    expect(await screen.findByText('tracker.interviewTime.failed')).toBeInTheDocument();
    fireEvent.click(save);
    expect(await screen.findByText('tracker.interviewTime.statusChanged')).toBeInTheDocument();
    expect(field).toHaveValue('2027-01-05T00:15');
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('hides the time editor after the application leaves interview', async () => {
    vi.mocked(getApplicationDetail).mockResolvedValue({ ...detail, status: 'accepted' });
    render(<CardDetailModal applicationId="a1" open onOpenChange={vi.fn()} onUpdated={vi.fn()} />);
    expect(await screen.findByText('tracker.columns.accepted')).toBeInTheDocument();
    expect(screen.queryByLabelText('tracker.interviewTime.label')).not.toBeInTheDocument();
  });
});
