import { describe, expect, it } from 'vitest';
import { createSaveEnvelope, migrateSaveState, NewerSaveVersionError, parseSavePayload, SAVE_SYSTEM_VERSION, verifySaveEnvelope } from './saveSystem';

const defaults: any = {
  player: { id: 'p1', name: 'NetAdmin', level: 1, title: 'Help Desk Tech', floor: 5, credits: 0, reputation: 0, xp: 0, xpToNextLevel: 500 },
  settings: {},
  inventory: {},
  activeTicket: null,
  activeLab: null,
  availableTickets: [],
  currentView: 'office',
  timeOfDay: 14,
  currentFloor: 'basement',
  elevatorOpen: false,
  connectedNodeId: null,
  playerPosition: { x: 0, y: 0, z: -1, rotation: 0, pose: 'seated', isMoving: false },
  lastSavedAt: null,
  uptime: { sessionId: null, isTracking: false, startedAt: null, nodes: {}, totalUptimeSeconds: 0, totalDowntimeSeconds: 0, uptimePercentage: 100, pointsEarned: 0, totalIncidents: 0 },
  sessionHistory: [],
  tutorial: { active: false, step: 'welcome', skipped: false, graduationShown: false },
  sandboxState: { active: false, activeLabId: null, showSolution: false, showDiff: false },
  shopState: { ownedItems: [], activeConsumables: [] },
  prestigeState: { prestigeLevel: 0, prestigeMultiplier: 1, persistedUpgrades: [] },
  dailyChallengeState: null,
};

describe('saveSystem', () => {
  it('creates a checksummed save envelope for the current version', () => {
    const envelope = createSaveEnvelope(defaults, new Date('2026-07-05T00:00:00.000Z'));
    expect(envelope.version).toBe(SAVE_SYSTEM_VERSION);
    expect(envelope.state.saveVersion).toBe(SAVE_SYSTEM_VERSION);
    expect(envelope.checksum).toMatch(/^[0-9a-f]{8}$/);
    expect(verifySaveEnvelope(envelope)).toBe(true);
  });

  it('migrates legacy saves through ordered defaults', () => {
    const migrated = migrateSaveState({ player: defaults.player, settings: defaults.settings, inventory: defaults.inventory }, 0, defaults);
    expect(migrated.saveVersion).toBe(SAVE_SYSTEM_VERSION);
    expect(migrated.currentFloor).toBe('basement');
    expect(migrated.shopState).toEqual({ ownedItems: [], activeConsumables: [] });
  });

  it('rejects newer saves gracefully', () => {
    expect(() => migrateSaveState({}, SAVE_SYSTEM_VERSION + 1, defaults)).toThrow(NewerSaveVersionError);
  });


  it('rejects incomplete save payloads after migration', () => {
    expect(() => migrateSaveState({ player: defaults.player }, SAVE_SYSTEM_VERSION, {})).toThrow(/missing required fields/);
  });

  it('returns null for tampered checksummed imports', () => {
    const envelope = createSaveEnvelope(defaults);
    const tampered = JSON.stringify({ ...envelope, state: { ...envelope.state, currentFloor: 'floor5' } });
    expect(parseSavePayload(tampered, defaults)).toBeNull();
  });
});
