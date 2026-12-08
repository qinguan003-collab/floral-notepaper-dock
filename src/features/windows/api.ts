import { invoke } from "@tauri-apps/api/core";

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function openNotepadWindow(noteId?: string, bounds?: WindowBounds): Promise<string> {
  return invoke("open_notepad_window", {
    noteId: noteId ?? null,
    bounds: bounds ?? null,
  });
}

export function openTileWindow(noteId: string, bounds?: WindowBounds): Promise<string> {
  return invoke("open_tile_window", { noteId, bounds: bounds ?? null });
}

export function toggleTileWindow(noteId: string, bounds?: WindowBounds): Promise<boolean> {
  return invoke("toggle_tile_window", { noteId, bounds: bounds ?? null });
}

export function openNoteInEditor(noteId: string): Promise<void> {
  return invoke("open_note_in_editor", { noteId });
}

export type DockSide = "left" | "right";

export function openDockWindow(side: DockSide, count: number): Promise<WindowBounds> {
  return invoke("desktop_open_dock_window", { side, count });
}

export function resizeDockWindow(side: DockSide, count: number): Promise<void> {
  return invoke("desktop_resize_dock_window", { side, count });
}

export function snapDockToEdge(count: number): Promise<DockSide> {
  return invoke("desktop_snap_dock_to_edge", { count });
}

export function openDockedNote(noteId: string, side: DockSide): Promise<string> {
  return invoke("desktop_open_docked_note", { noteId, side });
}

export function closeDockWindow(): Promise<void> {
  return invoke("desktop_close_dock_window");
}

export function takeStartupFile(): Promise<string | null> {
  return invoke("take_startup_file");
}
