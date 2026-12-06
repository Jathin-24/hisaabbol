package app.hisaabbol.notiflistener;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.database.Cursor;
import android.os.PowerManager;
import android.provider.Telephony;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;

import java.util.HashSet;
import java.util.Set;

public class HBNotificationListenerModule extends ReactContextBaseJavaModule {
    private final ReactApplicationContext ctx;

    public HBNotificationListenerModule(ReactApplicationContext context) {
        super(context);
        this.ctx = context;
    }

    @Override
    public String getName() { return "HBNotificationListener"; }

    @ReactMethod
    public void getPermissionStatus(Promise promise) {
        Set<String> enabled = NotificationManagerCompat.getEnabledListenerPackages(ctx);
        promise.resolve(enabled.contains(ctx.getPackageName()) ? "authorized" : "denied");
    }

    @ReactMethod
    public void requestPermission() {
        Intent i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
    }

    @ReactMethod
    public void setAllowedPackages(ReadableArray pkgs) {
        Set<String> s = new HashSet<>();
        for (int i = 0; i < pkgs.size(); i++) {
            String p = pkgs.getString(i);
            if (p != null && !p.isEmpty()) s.add(p);
        }
        SharedPreferences.Editor e = ctx.getSharedPreferences(HBNotificationListenerService.PREFS, Context.MODE_PRIVATE).edit();
        e.putStringSet(HBNotificationListenerService.KEY_ALLOWED, s).apply();
    }

    @ReactMethod
    public void setAllNotificationsEnabled(boolean enabled) {
        ctx.getSharedPreferences(HBNotificationListenerService.PREFS, Context.MODE_PRIVATE)
            .edit().putBoolean(HBNotificationListenerService.KEY_ALL_NOTIFICATIONS, enabled).apply();
    }

    @ReactMethod
    public void isIgnoringBatteryOptimizations(Promise promise) {
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        promise.resolve(pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName()));
    }

    @ReactMethod
    public void requestIgnoreBatteryOptimizations() {
        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + ctx.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
    }

    @ReactMethod
    public void readInbox(int limit, int offset, Promise promise) {
        if (limit < 1 || limit > 500 || offset < 0 || offset > 100000) {
            promise.reject("invalid_range", "SMS import range is outside the supported limits.");
            return;
        }
        String[] columns = {
            Telephony.Sms._ID,
            Telephony.Sms.ADDRESS,
            Telephony.Sms.BODY,
            Telephony.Sms.DATE
        };
        try (Cursor cursor = ctx.getContentResolver().query(
            Telephony.Sms.Inbox.CONTENT_URI,
            columns,
            null,
            null,
            Telephony.Sms.DATE + " DESC"
        )) {
            WritableArray messages = Arguments.createArray();
            if (cursor != null) {
                int idColumn = cursor.getColumnIndexOrThrow(Telephony.Sms._ID);
                int addressColumn = cursor.getColumnIndexOrThrow(Telephony.Sms.ADDRESS);
                int bodyColumn = cursor.getColumnIndexOrThrow(Telephony.Sms.BODY);
                int dateColumn = cursor.getColumnIndexOrThrow(Telephony.Sms.DATE);
                int count = 0;
                if (offset > 0) cursor.moveToPosition(offset - 1);
                while (count < limit && cursor.moveToNext()) {
                    WritableMap message = Arguments.createMap();
                    message.putString("id", cursor.getString(idColumn));
                    message.putString("sender", cursor.getString(addressColumn));
                    message.putString("text", cursor.getString(bodyColumn));
                    message.putString("time", cursor.getString(dateColumn));
                    messages.pushMap(message);
                    count++;
                }
            }
            promise.resolve(messages);
        } catch (Exception e) {
            promise.reject("sms_read_failed", "Could not read the SMS inbox.", e);
        }
    }

    @ReactMethod
    public void setSmsMonitoringEnabled(boolean enabled) {
        ctx.getSharedPreferences(HBNotificationListenerService.PREFS, Context.MODE_PRIVATE)
            .edit().putBoolean(HBSmsReceiver.KEY_ENABLED, enabled).apply();
    }
}
