import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { listNotes } from "../features/notes/api";
import type { NoteMetadata } from "../features/notes/types";
import {
  closeDockWindow,
  openDockWindow,
  openDockedNote,
  resizeDockWindow,
  snapDockToEdge,
} from "../features/windows/api";
import { startCurrentWindowDrag } from "../features/windows/controls";
import {
  addNoteToDock,
  getDockState,
  listenDockStateFromOtherWindows,
  removeNoteFromDock,
  setDockState,
  watchDockState,
  type DockState,
} from "../features/windows/dockState";

const EMPTY_STATE: DockState = { noteIds: [], side: "right" };

/** 贴在屏幕边缘的便笺栏：折叠时是一列胶囊标签，点击展开对应便笺。 */
export function EdgeDock() {
  const [state, setState] = useState<DockState>(EMPTY_STATE);
  const [notes, setNotes] = useState<NoteMetadata[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const refreshNotes = useCallback(() => {
    listNotes()
      .then(setNotes)
      .catch(() => undefined);
  }, []);

  const syncAndResize = useCallback((next: DockState) => {
    setState(next);
    void resizeDockWindow(next.side, next.noteIds.length);
  }, []);

  useEffect(() => {
    let alive = true;
    getDockState()
      .then((loaded) => {
        if (alive) syncAndResize(loaded);
      })
      .catch(() => undefined);
    refreshNotes();

    const stopLocal = watchDockState((next) => syncAndResize(next));
    let stopRemote: (() => void) | undefined;
    void listenDockStateFromOtherWindows((next) => {
      syncAndResize(next);
      refreshNotes();
    }).then((stop) => {
      if (alive) stopRemote = stop;
      else stop();
    });

    const onNotesChanged = () => refreshNotes();
    window.addEventListener("notes-changed", onNotesChanged);

    return () => {
      alive = false;
      stopLocal();
      stopRemote?.();
      window.removeEventListener("notes-changed", onNotesChanged);
    };
  }, [refreshNotes, syncAndResize]);

  const handleOpenNote = (noteId: string) => {
    void openDockedNote(noteId, stateRef.current.side).catch(() => undefined);
  };

  const handleRemove = (event: ReactMouseEvent, noteId: string) => {
    event.stopPropagation();
    void removeNoteFromDock(noteId)
      .then((next) => syncAndResize(next))
      .catch(() => undefined);
  };

  const handleDragStart = (event: ReactMouseEvent) => {
    if (event.button !== 0) return;
    void startCurrentWindowDrag().catch(() => undefined);
  };

  const handleDragEnd = () => {
    void snapDockToEdge(stateRef.current.noteIds.length)
      .then((side) => {
        const next: DockState = { ...stateRef.current, side };
        return setDockState(next).then(() => syncAndResize(next));
      })
      .catch(() => undefined);
  };

  const noteById = new Map(notes.map((note) => [note.id, note]));
  const visibleNotes = state.noteIds
    .map((id) => noteById.get(id))
    .filter((note): note is NoteMetadata => Boolean(note));

  return (
    <div className="w-full h-screen flex flex-col items-center justify-start gap-2 p-2 bg-transparent select-none">
      {/* 顶部抓手：按住可把整条吸附栏拖到另一边 */}
      <div
        onMouseDown={handleDragStart}
        onMouseUp={handleDragEnd}
        title="拖动可换边吸附"
        className="flex flex-col items-center justify-center gap-[3px] w-16 py-2 rounded-full cursor-grab active:cursor-grabbing app-surface-frame bg-cloud/90 border border-paper-deep/60 shadow-[0_2px_10px_rgba(0,0,0,0.12)]"
      >
        <span className="w-5 h-[2px] rounded-full bg-ink-ghost/60" />
        <span className="w-5 h-[2px] rounded-full bg-ink-ghost/60" />
        <span className="w-5 h-[2px] rounded-full bg-ink-ghost/60" />
      </div>

      {/* 便笺胶囊标签 */}
      <div className="w-full flex flex-col items-center gap-2 overflow-y-auto scrollbar-hidden">
        {visibleNotes.length === 0 && (
          <div className="text-[11px] text-ink-ghost/80 text-center leading-relaxed px-1 py-2">
            暂无吸附便笺
          </div>
        )}
        {visibleNotes.map((note) => (
          <button
            key={note.id}
            type="button"
            onClick={() => handleOpenNote(note.id)}
            onMouseDown={(event) => event.stopPropagation()}
            title={note.title}
            className="group max-w-full flex items-center gap-1.5 rounded-full px-3 py-2 app-surface-frame bg-cloud/92 border border-paper-deep/70 shadow-[0_2px_10px_rgba(0,0,0,0.14)] hover:border-bamboo/50 transition-colors cursor-pointer"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-bamboo shrink-0"
            >
              <path d="M5 12l4 4L19 6" />
            </svg>
            <span className="text-[12px] text-ink-soft truncate max-w-[64px]">
              {note.title || "未命名"}
            </span>
            <span
              role="button"
              aria-label="取消吸附"
              onClick={(event) => handleRemove(event, note.id)}
              className="ml-0.5 w-3.5 h-3.5 shrink-0 rounded-full flex items-center justify-center text-ink-ghost/60 hover:text-red-400 hover:bg-danger-bg/80 transition-colors"
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </span>
          </button>
        ))}
      </div>

      {/* 收起：关闭吸附栏窗口 */}
      <button
        type="button"
        onClick={() => void closeDockWindow()}
        onMouseDown={(event) => event.stopPropagation()}
        title="收起吸附栏"
        className="mt-auto flex items-center gap-1 rounded-full px-3 py-2 app-surface-frame bg-cloud/92 border border-paper-deep/70 text-ink-ghost hover:text-ink-soft hover:border-bamboo/50 transition-colors cursor-pointer text-[12px] shrink-0"
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {state.side === "right" ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
        </svg>
        收起
      </button>
    </div>
  );
}

/** 供主窗口调用的辅助：把便笺加入吸附栏并立刻显示吸附栏。 */
export async function pinNoteToEdge(noteId: string): Promise<void> {
  const next = await addNoteToDock(noteId);
  await openDockWindow(next.side, next.noteIds.length);
}
