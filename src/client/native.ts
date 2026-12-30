import type { SavedMatch } from "../store/matchArchive";

export interface NativeClient {
  platform: "desktop" | "android";
  store(summary: SavedMatch, raw: string): Promise<void>;
  list(): Promise<SavedMatch[]>;
  read(id: string, round?: number): Promise<string | null>;
  versions(id: string): Promise<number[]>;
  remove(id: string): Promise<void>;
  choose(kind?: "map" | "save"): Promise<string | null>;
  exportFile(name: string, raw: string): Promise<boolean>;
  fullscreen(): Promise<void>;
  setTheme?(mode: "light" | "dark" | "system"): void;
  systemDark?(): boolean;
  quit?(): Promise<void>;
  capture?(): Promise<boolean>;
  showFolder?(): Promise<string>;
  onClose?(cb: () => Promise<boolean>): () => void;
  onNotice?(cb: (text: string) => void): () => void;
  vibrate?(kind: "tap" | "success" | "impact"): void;
}

declare global {
  interface Window { surgea?: NativeClient }
}

export const client = typeof window === "undefined" ? undefined : window.surgea;
