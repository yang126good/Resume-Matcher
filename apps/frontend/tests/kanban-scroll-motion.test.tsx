import { fireEvent, render, screen } from '@testing-library/react';
import { useReducedMotion } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KanbanBoard } from '@/components/tracker/kanban-board';
import { APPLICATION_STATUS_ORDER, type Application } from '@/lib/api/tracker';

vi.mock('@/lib/i18n', () => ({ useTranslations: () => ({ t: (key: string) => key }) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/tracker',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/api/tracker', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/tracker')>();
  const card: Application = {
    application_id: 'a1',
    job_id: 'j1',
    resume_id: 'r1',
    master_resume_id: null,
    status: 'saved',
    company: 'Acme',
    role: 'Engineer',
    applied_at: null,
    interview_at: null,
    notes: null,
    interview_questions: [],
    position: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  const columns = Object.fromEntries(
    actual.APPLICATION_STATUS_ORDER.map((status, i) => [status, i === 0 ? [card] : []])
  );
  return { ...actual, listApplications: vi.fn().mockResolvedValue({ columns }) };
});

describe('KanbanBoard stage jump', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
    // The stage rail only shows when the stages overflow the board.
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(2000);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
  });
  afterEach(() => {
    scrollIntoView.mockClear();
    vi.mocked(useReducedMotion).mockReturnValue(false);
    vi.restoreAllMocks();
  });

  const jump = async () => {
    render(<KanbanBoard />);
    const stage = await screen.findByRole('button', {
      name: new RegExp(`tracker.columns.${APPLICATION_STATUS_ORDER[1]}`),
    });
    fireEvent.click(stage);
  };

  it('scrolls smoothly by default', async () => {
    await jump();
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
  });

  it('jumps instantly under reduced motion', async () => {
    vi.mocked(useReducedMotion).mockReturnValue(true);
    await jump();
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }));
  });
});
