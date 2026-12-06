import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NotificationHistoryEntry, QueuedIngest, Session } from './ingest';

const SESSION = 'hb_session', SERVER = 'hb_server', REGISTRATION_KEY = 'hb_registration_key', QUEUE = 'hb_ingest_queue', HISTORY = 'hb_notification_history';
const SMS_TRACKING = 'hb_sms_tracking', SMS_STORE_TEXT = 'hb_sms_store_text', ALL_NOTIFICATIONS = 'hb_all_notifications';
export const getSession = async (): Promise<Session | null> => { try { const v = await SecureStore.getItemAsync(SESSION); return v ? JSON.parse(v) : null; } catch { return null; } };
export const setSession = (s: Session) => SecureStore.setItemAsync(SESSION, JSON.stringify(s));
export const getServer = () => SecureStore.getItemAsync(SERVER);
export const setServer = (u: string) => SecureStore.setItemAsync(SERVER, u);
export const getRegistrationKey = () => SecureStore.getItemAsync(REGISTRATION_KEY);
export const setRegistrationKey = (key: string) => key ? SecureStore.setItemAsync(REGISTRATION_KEY, key) : SecureStore.deleteItemAsync(REGISTRATION_KEY);
export const clearAll = async () => { await SecureStore.deleteItemAsync(SESSION); await AsyncStorage.removeItem(QUEUE); };
export async function getNotificationHistory(): Promise<NotificationHistoryEntry[]> {
  return JSON.parse((await AsyncStorage.getItem(HISTORY)) || '[]');
}
export async function recordNotificationHistory(entry: NotificationHistoryEntry): Promise<void> {
  const entries = await getNotificationHistory();
  const safeEntry: NotificationHistoryEntry = {
    id: entry.id,
    receivedAt: entry.receivedAt,
    app: entry.app,
    outcome: entry.outcome,
    ...(entry.direction ? { direction: entry.direction } : {}),
    ...(Number.isFinite(entry.amountPaise) ? { amountPaise: entry.amountPaise } : {}),
    ...(typeof entry.counterparty === 'string' ? { counterparty: entry.counterparty.slice(0, 120) } : {}),
    ...(entry.app === 'sms.inbox' && typeof entry.sender === 'string' ? { sender: entry.sender.slice(0, 120) } : {}),
    ...(typeof entry.rawText === 'string' ? { rawText: entry.rawText.slice(0, 4000) } : {}),
  };
  const previous = entries.find(item => item.id === entry.id);
  if (previous) {
    if (!safeEntry.sender && previous.sender) safeEntry.sender = previous.sender;
    if (!safeEntry.rawText && previous.rawText) safeEntry.rawText = previous.rawText;
  }
  const next = [safeEntry, ...entries.filter(x => x.id !== entry.id)]
    .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt))
    .slice(0, 100);
  await AsyncStorage.setItem(HISTORY, JSON.stringify(next));
}
export const clearNotificationHistory = () => AsyncStorage.removeItem(HISTORY);
export async function deleteNotificationHistoryEntry(id: string): Promise<void> {
  const entries = await getNotificationHistory();
  await AsyncStorage.setItem(HISTORY, JSON.stringify(entries.filter(entry => entry.id !== id)));
}
export async function getSmsSettings(): Promise<{ tracking: boolean; storeText: boolean; allNotifications: boolean }> {
  const [tracking, storeText, allNotifications] = await Promise.all([
    AsyncStorage.getItem(SMS_TRACKING), AsyncStorage.getItem(SMS_STORE_TEXT), AsyncStorage.getItem(ALL_NOTIFICATIONS),
  ]);
  return { tracking: tracking === 'true', storeText: storeText === 'true', allNotifications: allNotifications === 'true' };
}
export const setSmsTracking = (enabled: boolean) => AsyncStorage.setItem(SMS_TRACKING, String(enabled));
export async function setAllNotificationCapture(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(ALL_NOTIFICATIONS, String(enabled));
  if (!enabled) {
    const entries = await getNotificationHistory();
    await AsyncStorage.setItem(HISTORY, JSON.stringify(entries.map(({ rawText, sender, ...entry }) =>
      entry.app === 'sms.inbox' ? { ...entry, rawText, sender } : entry)));
  }
}
export async function setSmsStoreText(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(SMS_STORE_TEXT, String(enabled));
  if (!enabled) {
    const entries = await getNotificationHistory();
    const withoutSmsText = entries.map(({ rawText, sender, ...entry }) => entry.app === 'sms.inbox' ? entry : { ...entry, rawText, sender });
    await AsyncStorage.setItem(HISTORY, JSON.stringify(withoutSmsText));
  }
}
export async function shouldStoreSmsText(): Promise<boolean> {
  return (await AsyncStorage.getItem(SMS_STORE_TEXT)) === 'true';
}
export async function shouldStoreNotificationText(): Promise<boolean> {
  return (await AsyncStorage.getItem(ALL_NOTIFICATIONS)) === 'true';
}
export const queue = {
  async push(i: QueuedIngest) { const q = JSON.parse((await AsyncStorage.getItem(QUEUE)) || '[]'); q.push(i); await AsyncStorage.setItem(QUEUE, JSON.stringify(q.slice(-200))); },
  async drain(): Promise<QueuedIngest[]> { const q = JSON.parse((await AsyncStorage.getItem(QUEUE)) || '[]'); await AsyncStorage.removeItem(QUEUE); return q; },
};
