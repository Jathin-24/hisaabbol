import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockStorage = vi.hoisted(() => ({ data: new Map<string, string>() }));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => mockStorage.data.get(key) ?? null,
    setItem: async (key: string, value: string) => { mockStorage.data.set(key, value); },
    removeItem: async (key: string) => { mockStorage.data.delete(key); },
  },
}));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
}));

import { clearNotificationHistory, deleteNotificationHistoryEntry, getNotificationHistory, getSmsSettings, recordNotificationHistory, setAllNotificationCapture, setSmsStoreText, shouldStoreNotificationText } from '../src/storage';

describe('notification history storage', () => {
  beforeEach(() => mockStorage.data.clear());

  it('keeps only the latest 100 entries', async () => {
    for (let i = 0; i < 101; i++) {
      const entry = Object.assign({
        id: `entry-${i}`, receivedAt: new Date(1_700_000_000_000 + i * 1000).toISOString(),
        app: 'com.phonepe.app', outcome: 'saved' as const, direction: 'debit' as const, amountPaise: 1000,
        counterparty: 'Cafe',
      });
      await recordNotificationHistory(entry);
    }

    const entries = await getNotificationHistory();
    expect(entries).toHaveLength(100);
    expect(entries[0].id).toBe('entry-100');
  });

  it('updates an existing event and clears history', async () => {
    const initial = { id: 'same', receivedAt: new Date().toISOString(), app: 'messages', outcome: 'queued' as const };
    await recordNotificationHistory(initial);
    await recordNotificationHistory({ ...initial, outcome: 'saved' });
    expect(await getNotificationHistory()).toHaveLength(1);
    expect((await getNotificationHistory())[0].outcome).toBe('saved');
    await clearNotificationHistory();
    expect(await getNotificationHistory()).toEqual([]);
  });

  it('keeps all-app notification capture off until explicitly enabled', async () => {
    expect(await getSmsSettings()).toEqual({ tracking: false, storeText: false, allNotifications: false });
    expect(await shouldStoreNotificationText()).toBe(false);
    await setAllNotificationCapture(true);
    expect((await getSmsSettings()).allNotifications).toBe(true);
    expect(await shouldStoreNotificationText()).toBe(true);
  });

  it('stores opted-in message text locally and supports deleting one entry', async () => {
    await recordNotificationHistory({
      id: 'sms-1', receivedAt: new Date().toISOString(), app: 'sms.inbox', outcome: 'prompt',
      sender: 'HDFCBK', rawText: 'Paid Rs 100 to Cafe',
    });
    await recordNotificationHistory({
      id: 'notification-1', receivedAt: new Date().toISOString(), app: 'com.phonepe.app', outcome: 'prompt',
      rawText: 'must not be stored',
    });
    const entries = await getNotificationHistory();
    expect(entries.find(entry => entry.id === 'sms-1')?.rawText).toBe('Paid Rs 100 to Cafe');
    expect(entries.find(entry => entry.id === 'notification-1')?.rawText).toBe('must not be stored');
    await deleteNotificationHistoryEntry('sms-1');
    expect(await getNotificationHistory()).toHaveLength(1);
  });

  it('preserves opted-in SMS text when queued ingest updates its history result', async () => {
    const entry = {
      id: 'sms-queued', receivedAt: new Date().toISOString(), app: 'sms.inbox',
      outcome: 'queued' as const, rawText: 'Paid Rs 100 to Cafe', sender: 'HDFCBK',
    };
    await recordNotificationHistory(entry);
    await recordNotificationHistory({ ...entry, outcome: 'prompt', rawText: undefined, sender: undefined });
    expect((await getNotificationHistory())[0]).toMatchObject({ rawText: entry.rawText, sender: entry.sender });
  });

  it('erases previously stored SMS text when the user turns off text storage', async () => {
    await recordNotificationHistory({
      id: 'sms-text', receivedAt: new Date().toISOString(), app: 'sms.inbox', outcome: 'prompt',
      sender: 'HDFCBK', rawText: 'Paid Rs 100 to Cafe',
    });
    await setSmsStoreText(false);
    expect((await getNotificationHistory())[0]).not.toHaveProperty('rawText');
    expect((await getNotificationHistory())[0]).not.toHaveProperty('sender');
  });

  it('erases all-app notification text without erasing opted-in SMS text', async () => {
    await recordNotificationHistory({
      id: 'sms-kept', receivedAt: new Date().toISOString(), app: 'sms.inbox', outcome: 'ignored',
      rawText: 'Keep this SMS',
    });
    await recordNotificationHistory({
      id: 'notification-erased', receivedAt: new Date().toISOString(), app: 'com.chat.app', outcome: 'ignored',
      rawText: 'Erase this notification',
    });
    await setAllNotificationCapture(false);
    const entries = await getNotificationHistory();
    expect(entries.find(entry => entry.id === 'sms-kept')?.rawText).toBe('Keep this SMS');
    expect(entries.find(entry => entry.id === 'notification-erased')).not.toHaveProperty('rawText');
  });
});
