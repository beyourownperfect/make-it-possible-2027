// Living YEAR_LOG_2027.md panel tucked inside Archive.
// Always works in every browser via Copy / Copy + AI Summary Prompt / Download .md,
// plus optional Chromium File System Access API auto-sync directly to disk!

import { useMemo, useState } from 'react';
import { Copy, Download, FileText, FolderSync, Sparkles, Trash2 } from 'lucide-react';
import type { ActivityEvent, BoardState } from '../../domain/board';
import { buildAiSummaryPrompt, generateYearLogMarkdown } from '../../domain/yearLog';
import { isFileSyncSupported } from '../../services/localMarkdownSync';
import { playSaveChime, playSoftTap } from '../../audio/foley';

interface YearLogPanelProps {
  board: BoardState;
  events: ActivityEvent[];
  linkedFileName: string | null;
  syncStatus: 'idle' | 'synced' | 'needs-permission';
  onLinkFile: () => void;
  onClearLog: () => void;
  onNotify: (msg: string) => void;
}

export function YearLogPanel({
  board,
  events,
  linkedFileName,
  syncStatus,
  onLinkFile,
  onClearLog,
  onNotify,
}: YearLogPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const fileSyncAvailable = isFileSyncSupported();

  const markdown = useMemo(
    () => generateYearLogMarkdown(board, events),
    [board, events],
  );

  const wordCount = board.mindMap.nodes.filter((n) => n.kind === 'category').length;
  const noteCount = board.mindMap.nodes.filter((n) => n.kind === 'note').length;
  const journalCount = board.bingo.tiles.filter((t) => Boolean(t.completionJournal?.entry.trim())).length;

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      playSaveChime();
      onNotify(msg);
    } catch {
      onNotify('Clipboard access blocked — use Download .md instead.');
    }
  };

  const downloadMarkdown = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `YEAR_LOG_${board.year}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    playSaveChime();
    onNotify(`Downloaded YEAR_LOG_${board.year}.md`);
  };

  return (
    <section className="rounded-2xl bg-white text-[#231942] border-[2.5px] border-[#231942] shadow-[6px_6px_0_#231942] p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="w-5 h-5 text-[#2d63e2]" />
            <h2 className="font-editorial text-xl sm:text-2xl font-bold">
              YEAR_LOG_{board.year}.md
            </h2>
            <span className="font-stamp text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#ffd166] border border-[#231942]">
              Live · Auto-Updated
            </span>
          </div>
          <p className="text-sm text-[#5a5075] mt-1 leading-relaxed">
            Records every goal, mind-map Word, string connection, photo event, journal reflection, and weekly habit check-in so you can paste the whole year into any AI at the end of 2027.
            <span className="block text-xs mt-0.5">
              Privacy note: your sealed Time Capsule letter body is <strong>never</strong> included here.
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            playSoftTap();
            setExpanded((v) => !v);
          }}
          className="min-h-[36px] px-3 rounded-lg bg-[#f8f6f0] border-2 border-[#231942] text-xs font-bold shrink-0 self-start"
        >
          {expanded ? 'Hide preview' : 'Show preview'}
        </button>
      </div>

      {/* Stat Chips */}
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-stamp font-bold">
        <span className="px-2.5 py-1 rounded-full bg-[#f8f6f0] border border-[#231942]">
          {board.bingo.tiles.length} goals
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#ebf6ef] border border-[#231942]">
          {wordCount} words
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#fff6d9] border border-[#231942]">
          {noteCount} notes
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#d7ecfa] border border-[#231942]">
          {journalCount} reflections
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#fce0eb] border border-[#231942]">
          {events.length} logged changes
        </span>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copyText(markdown, 'Copied YEAR_LOG_2027.md to clipboard!')}
          className="min-h-[42px] px-4 rounded-lg bg-[#231942] text-[#ffd166] border-2 border-[#231942] shadow-[2px_2px_0_#f05a3e] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#352761]"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>Copy .md</span>
        </button>

        <button
          type="button"
          onClick={() =>
            void copyText(
              buildAiSummaryPrompt(markdown),
              'Copied .md + Year-End AI Summary Prompt!',
            )
          }
          className="min-h-[42px] px-4 rounded-lg bg-[#f05a3e] hover:bg-[#d9482d] text-white border-2 border-[#231942] shadow-[2px_2px_0_#231942] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Copy + AI Summary Prompt</span>
        </button>

        <button
          type="button"
          onClick={downloadMarkdown}
          className="min-h-[42px] px-4 rounded-lg bg-[#46a87e] hover:bg-[#3a926c] text-[#14201b] border-2 border-[#231942] shadow-[2px_2px_0_#231942] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download .md</span>
        </button>

        {fileSyncAvailable && (
          <button
            type="button"
            onClick={onLinkFile}
            className="min-h-[42px] px-4 rounded-lg bg-[#d7ecfa] hover:bg-[#c1e2f9] text-[#231942] border-2 border-[#231942] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FolderSync className="w-3.5 h-3.5" />
            <span>
              {linkedFileName
                ? syncStatus === 'needs-permission'
                  ? `Reconnect ${linkedFileName}`
                  : `Auto-syncing: ${linkedFileName}`
                : 'Link local .md file'}
            </span>
          </button>
        )}

        {events.length > 0 && (
          <button
            type="button"
            onClick={() => {
              playSoftTap();
              onClearLog();
            }}
            className="min-h-[42px] px-3 rounded-lg bg-[#f8f6f0] hover:bg-[#fde9e5] text-[#b32f18] border-2 border-[#231942] text-xs font-bold inline-flex items-center gap-1 ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear history</span>
          </button>
        )}
      </div>

      {!fileSyncAvailable && (
        <p className="mt-2 text-[11px] text-[#5a5075]">
          Auto-writing directly to disk is available in Chrome &amp; Edge. On this browser, use Copy or Download anytime.
        </p>
      )}

      {/* Raw Markdown Preview */}
      {expanded && (
        <pre className="mt-4 max-h-96 overflow-auto rounded-xl bg-[#1b1730] text-[#faf6ed] border-2 border-[#231942] p-4 font-stamp text-xs leading-relaxed whitespace-pre-wrap">
          {markdown}
        </pre>
      )}
    </section>
  );
}
