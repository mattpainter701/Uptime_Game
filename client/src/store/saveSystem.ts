import type { GameSettings, Player, Ticket, Lab, GameView, TimeOfDay, UptimeState, PlayerPosition, ItemId, SessionRecord, TutorialState, SandboxState, FloorId, NPCState, InteractiveObjectState, WeatherState, AmbientSoundState, DeskCustomization, CoffeeBoost, PlayerShopState, PlayerPrestigeState, DailyChallengeState } from '../types/game';

export const SAVE_SYSTEM_VERSION = 7;

export interface PersistedGameState {
  player: Player;
  settings: GameSettings;
  inventory: Record<ItemId, number>;
  activeTicket: Ticket | null;
  activeLab: Lab | null;
  availableTickets: Ticket[];
  currentView: GameView;
  timeOfDay: TimeOfDay;
  currentFloor: FloorId;
  elevatorOpen: boolean;
  connectedNodeId: number | null;
  playerPosition: PlayerPosition;
  lastSavedAt: number | null;
  uptime: UptimeState;
  sessionHistory: SessionRecord[];
  tutorial: TutorialState;
  sandboxState: SandboxState;
  careerSnapshot?: string | null;
  npcs?: NPCState[];
  npcDialogue?: unknown;
  interactiveObjects?: InteractiveObjectState[];
  weather?: WeatherState;
  ambientSound?: AmbientSoundState;
  deskCustomization?: DeskCustomization;
  coffeeBoost?: CoffeeBoost;
  shopState?: PlayerShopState;
  prestigeState?: PlayerPrestigeState;
  dailyChallengeState?: DailyChallengeState | null;
  saveVersion: number;
}

export interface SaveEnvelope {
  state: PersistedGameState;
  version: number;
  exportedAt: string;
  checksum: string;
}

export type SaveDefaults = Partial<PersistedGameState>;

export class NewerSaveVersionError extends Error {
  readonly saveVersion: number;

  constructor(saveVersion: number) {
    super(`Save version ${saveVersion} is newer than supported version ${SAVE_SYSTEM_VERSION}`);
    this.saveVersion = saveVersion;
  }
}

export function checksumPayload(value: unknown): string {
  const input = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function createSaveEnvelope(state: Omit<PersistedGameState, 'saveVersion'>, now = new Date()): SaveEnvelope {
  const versionedState = { ...state, saveVersion: SAVE_SYSTEM_VERSION };
  const envelopeWithoutChecksum = {
    state: versionedState,
    version: SAVE_SYSTEM_VERSION,
    exportedAt: now.toISOString(),
  };
  return {
    ...envelopeWithoutChecksum,
    checksum: checksumPayload(envelopeWithoutChecksum),
  };
}

export function verifySaveEnvelope(envelope: SaveEnvelope): boolean {
  const { checksum, ...withoutChecksum } = envelope;
  return checksumPayload(withoutChecksum) === checksum;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeVersion(raw: unknown): number {
  if (!isRecord(raw)) return 0;
  const state = isRecord(raw.state) ? raw.state : undefined;
  return Number(raw.version ?? state?.saveVersion ?? raw._saveVersion ?? state?._saveVersion ?? 0);
}

function hasRequiredSaveFields(state: unknown): state is PersistedGameState {
  if (!isRecord(state)) return false;
  return (
    isRecord(state.player) &&
    isRecord(state.settings) &&
    isRecord(state.inventory) &&
    Array.isArray(state.availableTickets) &&
    typeof state.currentView === 'string' &&
    typeof state.timeOfDay === 'number' &&
    typeof state.currentFloor === 'string' &&
    isRecord(state.playerPosition) &&
    isRecord(state.uptime) &&
    Array.isArray(state.sessionHistory) &&
    isRecord(state.tutorial) &&
    isRecord(state.sandboxState)
  );
}

export function isPersistedGameState(state: unknown): state is PersistedGameState {
  return hasRequiredSaveFields(state);
}

const migrations: Record<number, (state: Record<string, unknown>, defaults: SaveDefaults) => Record<string, unknown>> = {
  0: (state, defaults) => ({ ...defaults, ...state }),
  1: (state) => ({ ...state, sessionHistory: state.sessionHistory ?? [] }),
  2: (state, defaults) => ({ ...state, tutorial: state.tutorial ?? defaults.tutorial }),
  3: (state, defaults) => ({ ...state, sandboxState: state.sandboxState ?? defaults.sandboxState, careerSnapshot: state.careerSnapshot ?? null }),
  4: (state, defaults) => ({
    ...state,
    npcs: state.npcs ?? defaults.npcs,
    npcDialogue: state.npcDialogue ?? defaults.npcDialogue,
    interactiveObjects: state.interactiveObjects ?? defaults.interactiveObjects,
    weather: state.weather ?? defaults.weather,
    ambientSound: state.ambientSound ?? defaults.ambientSound,
    deskCustomization: state.deskCustomization ?? defaults.deskCustomization,
    coffeeBoost: state.coffeeBoost ?? defaults.coffeeBoost,
  }),
  5: (state, defaults) => ({
    ...state,
    shopState: state.shopState ?? defaults.shopState,
    prestigeState: state.prestigeState ?? defaults.prestigeState,
    dailyChallengeState: state.dailyChallengeState ?? defaults.dailyChallengeState ?? null,
  }),
  6: (state) => ({ ...state, saveVersion: SAVE_SYSTEM_VERSION }),
};

export function migrateSaveState(rawState: unknown, rawVersion: number, defaults: SaveDefaults): PersistedGameState {
  if (rawVersion > SAVE_SYSTEM_VERSION) {
    throw new NewerSaveVersionError(rawVersion);
  }

  if (!isRecord(rawState)) {
    throw new Error('Invalid save file: expected an object payload');
  }

  let migrated: Record<string, unknown> = { ...rawState };
  for (let version = rawVersion; version < SAVE_SYSTEM_VERSION; version += 1) {
    migrated = migrations[version]?.(migrated, defaults) ?? migrated;
  }

  const versioned = { ...defaults, ...migrated, saveVersion: SAVE_SYSTEM_VERSION };
  if (!hasRequiredSaveFields(versioned)) {
    throw new Error('Invalid save file: missing required fields');
  }
  return versioned;
}

export function parseSavePayload(json: string, defaults: SaveDefaults): PersistedGameState | null {
  const parsed = JSON.parse(json);
  const version = normalizeVersion(parsed);
  if (version > SAVE_SYSTEM_VERSION) {
    throw new NewerSaveVersionError(version);
  }

  if (parsed.checksum && !verifySaveEnvelope(parsed)) {
    console.error('Invalid save file: checksum mismatch');
    return null;
  }

  const rawState = isRecord(parsed) && parsed.state !== undefined ? parsed.state : parsed;
  return migrateSaveState(rawState, version, defaults);
}
