// Configurações Pessoais kept in this browser (there is no account server yet). One small module so the editor,
// the Tabela de Medidas and the settings page all read the same choices; the storage is injectable so tests run headless.
function preferences(){try{return window.localStorage}catch{return null}}
const appStorage = preferences();
const fullKeyOf = (key:string) => key;

export type DecimalPlaces = 1 | 2;
/** Same names as the editor's print dialog uses, minus "Customizar" (it needs its own width and height). */
export type UserPaperKind = 'a4' | 'a3' | 'letter' | 'plotter' | 'total';
export type UserOrientation = 'portrait' | 'landscape';

export interface UserSettings {
  decimals: DecimalPlaces;
  paper: UserPaperKind;
  orientation: UserOrientation;
}

/** The part of the app storage this module needs. */
export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const userSettingsStorageKey = 'moldai.cad.userSettings';

export const defaultUserSettings: UserSettings = { decimals: 2, paper: 'a4', orientation: 'portrait' };

const paperKinds: readonly UserPaperKind[] = ['a4', 'a3', 'letter', 'plotter', 'total'];

let storage: SettingsStorage | null = appStorage;
let cached: UserSettings | null = null;

/** Tests give a fake storage (or null for "no storage"); it also forgets what was read before. */
export function useSettingsStorage(source: SettingsStorage | null): void {
  storage = source;
  cached = null;
}

/** Anything unreadable or out of range falls back to the default, so a broken value never reaches the screen. */
export function parseUserSettings(raw: string | null): UserSettings {
  if (!raw) return { ...defaultUserSettings };
  try {
    const data = JSON.parse(raw) as Partial<UserSettings>;
    return {
      decimals: data.decimals === 1 ? 1 : 2,
      paper: paperKinds.includes(data.paper as UserPaperKind) ? (data.paper as UserPaperKind) : defaultUserSettings.paper,
      orientation: data.orientation === 'landscape' ? 'landscape' : 'portrait',
    };
  } catch {
    return { ...defaultUserSettings };
  }
}

export function readUserSettings(): UserSettings {
  if (cached) return cached;
  let raw: string | null = null;
  try {
    raw = storage?.getItem(userSettingsStorageKey) ?? null;
  } catch {
    // Storage blocked: the defaults apply for this visit.
  }
  cached = parseUserSettings(raw);
  return cached;
}

export function saveUserSettings(next: UserSettings): void {
  cached = parseUserSettings(JSON.stringify(next));
  try {
    storage?.setItem(userSettingsStorageKey, JSON.stringify(cached));
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
}

// Another tab (the editor opens in its own tab) saved new settings: forget the cached copy.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event) => {
    if (event.key === fullKeyOf(userSettingsStorageKey)) cached = null;
  });
}
