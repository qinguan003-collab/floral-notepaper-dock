import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { DockSide } from "./api";

export interface DockState {
  noteIds: string[];
  side: DockSide;
}

export const DOCK_STATE_CHANGED_EVENT = "floral-notepaper:dock-state-changed";

export function getDockState(): Promise<DockState> {
  return invoke("edge_dock_state_get");
}

export async function setDockState(state: DockState): Promise<void> {
  await invoke("edge_dock_state_set", { state });
  window.dispatchEvent(
    new CustomEvent(DOCK_STATE_CHANGED_EVENT, { detail: { state } }),
  );
}

/** 把一条便笺加入吸附栏；已存在时不重复添加。返回是否发生了变化。 */
export async function addNoteToDock(noteId: string): Promise<DockState> {
  const state = await getDockState();
  if (!state.noteIds.includes(noteId)) {
    state.noteIds = [...state.noteIds, noteId];
    await setDockState(state);
  }
  return state;
}

/** 从吸附栏移除一条便笺（不删除便笺本身）。 */
export async function removeNoteFromDock(noteId: string): Promise<DockState> {
  const state = await getDockState();
  state.noteIds = state.noteIds.filter((id) => id !== noteId);
  await setDockState(state);
  return state;
}

/** 监听同窗口内其他组件引起的吸附状态变化。 */
export function watchDockState(
  handler: (state: DockState) => void,
): () => void {
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<{ state?: DockState }>).detail;
    if (detail?.state) handler(detail.state);
  };
  window.addEventListener(DOCK_STATE_CHANGED_EVENT, listener);
  return () => window.removeEventListener(DOCK_STATE_CHANGED_EVENT, listener);
}

/** 监听其它窗口（主窗口 / 吸附栏）保存的状态变化。 */
export function listenDockStateFromOtherWindows(
  handler: (state: DockState) => void,
): Promise<() => void> {
  return listen<DockState>("dock-state-changed", (event) => handler(event.payload));
}
