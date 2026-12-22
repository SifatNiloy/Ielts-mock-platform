"use client";
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";

/**
 * Highlighting and notes, as in the computer-delivered IELTS: select text, right-click, choose Highlight or Notes.
 * Right-click a highlight to clear it (or all of them). Click a note to read or change it.
 *
 * Uses the CSS Custom Highlight API: ranges are painted by the browser and the DOM is never modified,
 * so it is safe on text that React renders and re-renders. Only text inside an element with
 * `data-hl-zone` can be marked.
 */

interface Mark {
  id: number;
  range: Range;
  note?: string;
}

type Menu =
  | { kind: "selection"; x: number; y: number; range: Range }
  | { kind: "mark"; x: number; y: number; ids: number[]; noteId?: number }
  | { kind: "unsupported"; x: number; y: number };

interface NoteEdit {
  id: number;
  x: number;
  y: number;
  text: string;
}

const supported = () => typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  if (d.caretRangeFromPoint) {
    const r = d.caretRangeFromPoint(x, y);
    return r ? { node: r.startContainer, offset: r.startOffset } : null;
  }
  return null;
}

const zoneOf = (n: Node | null) => (n ? (n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest("[data-hl-zone]") ?? null : null);
const isField = (el: EventTarget | null) => el instanceof HTMLElement && !!el.closest("input, textarea, select");

export function useHighlighter() {
  const marks = useRef<Mark[]>([]);
  const nextId = useRef(1);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [note, setNote] = useState<NoteEdit | null>(null);
  const [count, setCount] = useState(0);

  const paint = useCallback(() => {
    if (!supported()) return;
    // Ranges collapse when their text is removed (e.g. a part is re-rendered); drop those.
    marks.current = marks.current.filter((m) => !m.range.collapsed);
    CSS.highlights.set("exam-hl", new Highlight(...marks.current.filter((m) => m.note === undefined).map((m) => m.range)));
    CSS.highlights.set("exam-note", new Highlight(...marks.current.filter((m) => m.note !== undefined).map((m) => m.range)));
    setCount(marks.current.length);
  }, []);

  useEffect(
    () => () => {
      if (!supported()) return;
      CSS.highlights.delete("exam-hl");
      CSS.highlights.delete("exam-note");
    },
    [],
  );

  const marksAt = (x: number, y: number) => {
    const p = caretAt(x, y);
    if (!p) return [];
    return marks.current.filter((m) => {
      try {
        return m.range.comparePoint(p.node, p.offset) === 0;
      } catch {
        return false;
      }
    });
  };

  const onContextMenu = (e: ReactMouseEvent) => {
    if (isField(e.target)) return; // keep the normal menu in answer boxes
    const zone = zoneOf(e.target as Node);
    if (!zone) return;
    e.preventDefault();
    setNote(null);
    if (!supported()) return setMenu({ kind: "unsupported", x: e.clientX, y: e.clientY });
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.rangeCount) {
      const range = sel.getRangeAt(0);
      if (zoneOf(range.commonAncestorContainer) === zone && range.toString().trim()) return setMenu({ kind: "selection", x: e.clientX, y: e.clientY, range: range.cloneRange() });
    }
    const hit = marksAt(e.clientX, e.clientY);
    if (hit.length) return setMenu({ kind: "mark", x: e.clientX, y: e.clientY, ids: hit.map((m) => m.id), noteId: hit.find((m) => m.note !== undefined)?.id });
    if (marks.current.length) setMenu({ kind: "mark", x: e.clientX, y: e.clientY, ids: [] });
  };

  /** Left click on a note opens it. */
  const onClick = (e: ReactMouseEvent) => {
    if (menu) setMenu(null);
    if (isField(e.target) || !zoneOf(e.target as Node)) return;
    if (window.getSelection()?.isCollapsed === false) return;
    const n = marksAt(e.clientX, e.clientY).find((m) => m.note !== undefined);
    if (!n) return;
    if (note) saveNote(note.id, note.text);
    setNote({ id: n.id, x: e.clientX, y: e.clientY, text: n.note ?? "" });
  };

  const add = (range: Range, withNote: boolean, x: number, y: number) => {
    const id = nextId.current++;
    marks.current.push({ id, range, note: withNote ? "" : undefined });
    window.getSelection()?.removeAllRanges();
    paint();
    if (withNote) setNote({ id, x, y, text: "" });
  };

  const clear = (ids: number[]) => {
    marks.current = marks.current.filter((m) => !ids.includes(m.id));
    paint();
  };

  const saveNote = (id: number, text: string) => {
    const m = marks.current.find((x) => x.id === id);
    if (m) m.note = text;
    paint();
  };

  const close = () => setMenu(null);

  const overlay: ReactNode = (
    <>
      {menu && (
        <>
          <div className="fixed inset-0 z-50" onMouseDown={close} onContextMenu={(e) => (e.preventDefault(), close())} aria-hidden />
          <div role="menu" className="fixed z-50 min-w-40 border border-exam-fg bg-exam-bg py-1 text-[15px] text-exam-fg shadow-[0_4px_14px_rgba(0,0,0,0.25)]" style={{ left: Math.min(menu.x, window.innerWidth - 180), top: Math.min(menu.y, window.innerHeight - 120) }}>
            {menu.kind === "unsupported" && <p className="px-4 py-2 text-sm">Highlighting needs a recent Chrome, Edge, Safari or Firefox.</p>}
            {menu.kind === "selection" && (
              <>
                <MenuItem onClick={() => (add(menu.range, false, menu.x, menu.y), close())}>Highlight</MenuItem>
                <MenuItem onClick={() => (add(menu.range, true, menu.x, menu.y), close())}>Notes</MenuItem>
              </>
            )}
            {menu.kind === "mark" && (
              <>
                {menu.ids.length > 0 && (
                  <>
                    {menu.noteId != null && (
                      <MenuItem
                        onClick={() => {
                          const m = marks.current.find((x) => x.id === menu.noteId);
                          if (m) setNote({ id: m.id, x: menu.x, y: menu.y, text: m.note ?? "" });
                          close();
                        }}
                      >
                        Open note
                      </MenuItem>
                    )}
                    <MenuItem onClick={() => (clear(menu.ids), close())}>Clear</MenuItem>
                  </>
                )}
                <MenuItem onClick={() => (clear(marks.current.map((m) => m.id)), close())}>Clear all</MenuItem>
              </>
            )}
          </div>
        </>
      )}
      {note && (
        <div role="dialog" aria-label="Note" className="fixed z-50 w-72 border border-exam-fg bg-exam-bg p-3 text-exam-fg shadow-[0_4px_14px_rgba(0,0,0,0.25)]" style={{ left: Math.min(note.x, window.innerWidth - 300), top: Math.min(note.y + 12, window.innerHeight - 200) }}>
          <p className="mb-1.5 text-sm font-bold">Note</p>
          <textarea
            autoFocus
            value={note.text}
            onChange={(e) => setNote({ ...note, text: e.target.value })}
            onKeyDown={(e) => e.key === "Escape" && (saveNote(note.id, note.text), setNote(null))}
            rows={4}
            className="w-full resize-none border border-exam-line bg-exam-input p-2 text-sm text-exam-fg outline-none focus:border-exam-accent"
            placeholder="Type your note…"
          />
          <div className="mt-2 flex justify-between gap-2">
            <button type="button" className="px-2 py-1 text-sm underline" onClick={() => (clear([note.id]), setNote(null))}>
              Delete note
            </button>
            <button type="button" className="bg-exam-btn px-3 py-1 text-sm font-bold text-exam-btn-fg" onClick={() => (saveNote(note.id, note.text), setNote(null))}>
              Save
            </button>
          </div>
        </div>
      )}
    </>
  );

  return { onContextMenu, onClick, overlay, count };
}

function MenuItem({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="block w-full px-4 py-1.5 text-left hover:bg-exam-accent hover:text-exam-accent-fg focus:bg-exam-accent focus:text-exam-accent-fg focus:outline-none">
      {children}
    </button>
  );
}
