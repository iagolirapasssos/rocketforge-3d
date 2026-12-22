/**
 * Undo / redo of design changes (snapshots of state.config).
 * Call pushHistory() right before a change you want to be undoable.
 */
import { state } from './state.js';

const LIMIT = 60;
const undoStack = [];
const redoStack = [];

const snapshot = () => JSON.stringify({ config: state.config, selectedComp: state.selectedComp });

function restore(snap) {
  const s = JSON.parse(snap);
  state.config = s.config;
  state.selectedComp = s.selectedComp;
}

export function pushHistory() {
  const snap = snapshot();
  if (undoStack[undoStack.length - 1] === snap) return;
  undoStack.push(snap);
  if (undoStack.length > LIMIT) undoStack.shift();
  redoStack.length = 0;
}

export function undo() {
  if (!undoStack.length) return false;
  redoStack.push(snapshot());
  restore(undoStack.pop());
  return true;
}

export function redo() {
  if (!redoStack.length) return false;
  undoStack.push(snapshot());
  restore(redoStack.pop());
  return true;
}

export const canUndo = () => undoStack.length > 0;
export const canRedo = () => redoStack.length > 0;

/** Drops the last snapshot (when a change turned out to be a no-op). */
export function discardLastHistory() {
  undoStack.pop();
}
