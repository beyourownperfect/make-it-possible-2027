import 'fake-indexeddb/auto';
import { clear, get, set } from 'idb-keyval';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadBoardState } from '../../services/boardStore';
import { App } from '../App';

beforeEach(() => {
  sessionStorage.clear();
  return clear();
});

async function writeGoal(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(screen.getByRole('button', { name: 'Write goal 1' }));
  await user.type(screen.getByRole('textbox', { name: 'Write goal 1' }), `${text}{Enter}`);
}

/** A new visit, so the welcome curtain is there. */
async function openApp() {
  sessionStorage.clear();
  const user = userEvent.setup();
  render(<App />);
  // Let the saved board load first
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await user.click(screen.getByRole('button', { name: /turn lights on/i }));
  return user;
}

describe('Make it POSSIBLE! Vision Board v2', () => {
  it('opens dimmed, shows collapsed 3×3 size picker, journals a completed goal, and updates YEAR_LOG_2027.md', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Initial dimmed arrival curtain
    expect(screen.getByText('Turn the lights on.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /turn lights on/i }));

    // Renamed to Vision Board (never shows "Bingo")
    expect(screen.getByDisplayValue('2027 Vision Board')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^bingo$/i })).not.toBeInTheDocument();

    // Toggle Vision Board Dark Mode <-> Light Mode
    await user.click(screen.getByRole('button', { name: /switch to dark mode/i }));
    expect(document.documentElement.getAttribute('data-surface')).toBe('night');
    await user.click(screen.getByRole('button', { name: /switch to light mode/i }));
    expect(document.documentElement.getAttribute('data-surface')).toBe('newsprint');

    // 4x4 & 5x5 are collapsed/hidden until size pill is clicked
    expect(screen.queryByRole('button', { name: /4×4/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /5×5/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /change grid size/i }));
    expect(screen.getByRole('button', { name: /4×4/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /change grid size/i }));

    // The review waits for December 2027
    expect(screen.queryByRole('button', { name: /year-end review/i })).not.toBeInTheDocument();

    // A blank square is written on in place
    await writeGoal(user, 'Read 12 books that move me');

    // Marking a goal Done opens the Completion Journal modal
    await user.click(screen.getByRole('button', { name: /stamp read 12 books that move me complete/i }));
    expect(screen.getByRole('dialog', { name: /goal completion journal/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/completion journal reflection/i), 'Best quiet reading year ever.');
    await user.click(screen.getByRole('button', { name: /save reflection/i }));

    // Switch to Archive and verify YEAR_LOG_2027.md contains the reflection
    await user.click(screen.getByRole('button', { name: /^archive$/i }));
    expect(screen.getByRole('heading', { name: /YEAR_LOG_2027\.md/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Best quiet reading year ever\./i).length).toBeGreaterThan(0);
  }, 15000);

  it('uses Weekly habit tracker + empty dotted-grid Vision Board 2027 Mind Map and links to Archive log', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /turn lights on/i }));
    await user.click(screen.getByRole('button', { name: /^weekly$/i }));

    // Empty dotted-grid Mind Map centered on "Vision Board 2027"
    expect(screen.getByDisplayValue('Vision Board 2027')).toBeInTheDocument();
    // Old Canvas Note removed
    expect(screen.queryByText(/Canvas Note ·/i)).not.toBeInTheDocument();

    // Add "Health" word and pull out a reminder note
    await user.click(screen.getByRole('button', { name: /^health$/i }));
    expect(screen.getByDisplayValue('Health')).toBeInTheDocument();

    // Click Today button on the first habit
    const todayButtons = screen.getAllByRole('button', { name: /^today$/i });
    await user.click(todayButtons[0]!);

    // Check Weekly Page Guide opens cleanly
    await user.click(screen.getByRole('button', { name: /how to use this weekly page/i }));
    expect(screen.getByText(/How to use the Weekly Page/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /close page guide/i }));

    // Switch to Archive and verify "Health" is in YEAR_LOG_2027.md
    await user.click(screen.getByRole('button', { name: /^archive$/i }));
    expect(screen.getAllByText(/Health/i).length).toBeGreaterThan(0);
  }, 15000);
});

describe('blank squares', () => {
  it('offers ideas, swaps them, and undoes them', async () => {
    const user = await openApp();
    expect(screen.getAllByText('What do you want in 2027?')).toHaveLength(9);
    await user.click(screen.getByRole('button', { name: 'Suggest an idea for goal 2' }));
    expect(screen.getByRole('group', { name: 'Goal 2: Read 12 books that move me' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try another idea for goal 2' }));
    expect(screen.getByRole('group', { name: 'Goal 2: Take a slow weekend trip' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getAllByText('What do you want in 2027?')).toHaveLength(9);
  });
});

describe('welcome lights', () => {
  const curtain = () => screen.queryByRole('dialog', { name: 'Turn the lights on' });

  it('opens when every bulb is lit by hand, and does not repeat on a reload', async () => {
    render(<App />);
    expect(curtain()).toBeInTheDocument();
    for (const bulb of document.querySelectorAll('[data-bulb]')) {
      fireEvent.pointerDown(bulb);
      fireEvent.pointerUp(bulb);
    }
    await waitFor(() => expect(curtain()).not.toBeInTheDocument(), { timeout: 4000 });
    expect(screen.getByRole('button', { name: /toggle string lights/i })).toHaveAttribute('aria-pressed', 'true');

    cleanup();
    render(<App />);
    expect(curtain()).not.toBeInTheDocument();
  });
});

describe('year view', () => {
  it('adds up check-ins and opens a week', async () => {
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: /^weekly$/i }));
    await user.click(screen.getAllByRole('button', { name: /^today$/i })[0]!);
    await user.click(screen.getByRole('button', { name: /year view/i }));
    const habit = screen.getByRole('region', { name: /slow morning start/i });
    expect(habit).toHaveTextContent('1 check-in · goal met in 0 weeks');
    await user.click(within(habit).getByRole('button', { name: /1 of 5/ }));
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
  });
});

describe('saving', () => {
  it('saves at once when the page closes, and keeps the board after a habit title is cleared', async () => {
    const user = await openApp();
    fireEvent.change(screen.getByLabelText('Vision Board title'), { target: { value: 'My board' } });
    await user.click(screen.getByRole('button', { name: /^weekly$/i }));
    fireEvent.change(screen.getByLabelText(/habit title slow/i), { target: { value: '' } });
    fireEvent(window, new Event('pagehide'));
    await waitFor(async () => expect((await loadBoardState()).board.bingo.title).toBe('My board'));

    cleanup();
    await openApp();
    expect(screen.getByLabelText('Vision Board title')).toHaveValue('My board');
  });
});

describe('keeping the board safe', () => {
  const RECORD_KEY = 'mip2027:safekeeping';

  it('asks the browser to keep the board on the first edit, not on a visit', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persist, persisted: () => Promise.resolve(false) },
    });
    try {
      const user = await openApp();
      expect(persist).not.toHaveBeenCalled();
      fireEvent.change(screen.getByLabelText('Vision Board title'), { target: { value: 'Mine' } });
      fireEvent.change(screen.getByLabelText('Vision Board title'), { target: { value: 'Mine!' } });
      await waitFor(() => expect(persist).toHaveBeenCalled());
      expect(persist).toHaveBeenCalledTimes(1);
      await user.click(screen.getByRole('button', { name: /^archive$/i }));
      expect(await screen.findByText('Kept on this device')).toBeInTheDocument();
    } finally {
      Reflect.deleteProperty(navigator, 'storage');
    }
  });

  it('suggests a backup when one is overdue, and remembers Not now', async () => {
    await set(RECORD_KEY, { firstEditAt: '2026-01-01T00:00:00.000Z', lastBackupAt: null, snoozedAt: null });
    const user = await openApp();
    await user.click(await screen.findByRole('button', { name: /not now/i }, { timeout: 4000 }));
    expect(screen.queryByText(/time for a backup/i)).not.toBeInTheDocument();
    await waitFor(async () => expect((await get(RECORD_KEY)).snoozedAt).toBeTruthy());

    cleanup();
    await openApp();
    expect(screen.queryByText(/time for a backup/i)).not.toBeInTheDocument();
  });
});

describe('undo', () => {
  it('undoes a typed title in one step and leaves the letter alone', async () => {
    const user = await openApp();
    const title = screen.getByLabelText('Vision Board title');
    await user.clear(title);
    await user.type(title, 'Brave year');

    await user.click(screen.getByRole('button', { name: /open time capsule/i }));
    await user.type(screen.getByLabelText('Your letter'), 'Dear me');
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByLabelText('Vision Board title')).toHaveValue('2027 Vision Board');
    await user.click(screen.getByRole('button', { name: /open time capsule/i }));
    expect(screen.getByLabelText('Your letter')).toHaveValue('Dear me');
  });
});

describe('dialogs', () => {
  it('returns focus to the opener after Escape', async () => {
    const user = await openApp();
    const guide = screen.getByRole('button', { name: /page guide and tips/i });
    await user.click(guide);
    expect(screen.getByRole('button', { name: /close page guide/i })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(guide).toHaveFocus());
  });

  it('keeps a reflection when the journal is closed without choosing Skip', async () => {
    const user = await openApp();
    await writeGoal(user, 'Read 12 books');
    await user.click(screen.getByRole('button', { name: /stamp read 12 books/i }));
    const field = screen.getByLabelText(/completion journal reflection/i);
    expect(field).toHaveFocus();
    await user.type(field, 'Twelve and a half.');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: /^archive$/i }));
    expect(screen.getAllByText(/Twelve and a half\./).length).toBeGreaterThan(0);
  });

  it('asks before clearing the history', async () => {
    const user = await openApp();
    await user.click(screen.getByRole('button', { name: /switch to dark mode/i }));
    await user.click(screen.getByRole('button', { name: /^archive$/i }));
    await user.click(screen.getByRole('button', { name: /clear history/i }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /keep it/i }));
    expect(screen.getByText(/^1 logged changes$/)).toBeInTheDocument();
  });
});
