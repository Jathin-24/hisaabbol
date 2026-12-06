import { NativeModules, Platform } from 'react-native';

const Native = NativeModules.HBNotificationListener;
export const HEADLESS_TASK = 'HBNotification';

export async function getPermissionStatus() {
  if (Platform.OS !== 'android' || !Native) return 'unavailable';
  return Native.getPermissionStatus(); // 'authorized' | 'denied'
}
export function requestPermission() { if (Native) Native.requestPermission(); }
export function setAllowedPackages(pkgs) { if (Native) Native.setAllowedPackages(pkgs); }
export function setAllNotificationsEnabled(enabled) { if (Native) Native.setAllNotificationsEnabled(enabled); }
export async function isIgnoringBatteryOptimizations() { return Native ? Native.isIgnoringBatteryOptimizations() : true; }
export function requestIgnoreBatteryOptimizations() { if (Native) Native.requestIgnoreBatteryOptimizations(); }
export async function readInbox(limit, offset) {
  if (Platform.OS !== 'android' || !Native) throw new Error('SMS inbox import is available on Android only.');
  return Native.readInbox(limit, offset);
}
export function setSmsMonitoringEnabled(enabled) {
  if (Native) Native.setSmsMonitoringEnabled(enabled);
}
