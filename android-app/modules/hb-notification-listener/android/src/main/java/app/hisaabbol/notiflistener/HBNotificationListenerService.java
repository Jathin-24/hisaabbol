package app.hisaabbol.notiflistener;

import android.app.Notification;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import com.facebook.react.HeadlessJsTaskService;

import org.json.JSONObject;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Notifications are allow-listed by default; all apps are forwarded only after the user opts in. No icons or images are read.
 */
public class HBNotificationListenerService extends NotificationListenerService {
    private static final String TAG = "HBNotificationListener";
    static final String PREFS = "hb_notif_prefs";
    static final String KEY_ALLOWED = "allowed_packages";
    static final String KEY_ALL_NOTIFICATIONS = "all_notifications";

    // Defaults so the very first notifications work before JS has run. Package ids should be verified on a real device.
    static final Set<String> DEFAULTS = new HashSet<>(Arrays.asList(
        "com.google.android.apps.nbu.paisa.user", // Google Pay
        "com.phonepe.app",                         // PhonePe
        "net.one97.paytm",                         // Paytm
        "in.org.npci.upiapp",                      // BHIM
        "in.amazon.mShop.android.shopping",        // Amazon (Pay)
        "com.dreamplug.androidapp",                // CRED
        "com.google.android.apps.messaging",       // Google Messages
        "com.samsung.android.messaging",           // Samsung Messages
        "com.android.mms",                         // AOSP SMS
        "com.android.messaging"
    ));

    static Set<String> allowed(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        Set<String> s = p.getStringSet(KEY_ALLOWED, null);
        return s == null ? DEFAULTS : s;
    }

    static boolean allNotificationsEnabled(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ALL_NOTIFICATIONS, false);
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null) return;
            String pkg = sbn.getPackageName();
            Context ctx = getApplicationContext();
            if (pkg == null || pkg.equals(ctx.getPackageName())
                    || (!allNotificationsEnabled(ctx) && !allowed(ctx).contains(pkg))) return;
            Notification n = sbn.getNotification();
            if (n == null || n.extras == null) return;

            JSONObject o = new JSONObject();
            o.put("time", Long.toString(sbn.getPostTime()));
            o.put("app", pkg);
            o.put("title", str(n, Notification.EXTRA_TITLE));
            o.put("text", str(n, Notification.EXTRA_TEXT));
            o.put("bigText", str(n, Notification.EXTRA_BIG_TEXT));
            o.put("subText", str(n, Notification.EXTRA_SUB_TEXT));

            Intent svc = new Intent(ctx, HBHeadlessTaskService.class);
            svc.putExtra("notification", o.toString());
            HeadlessJsTaskService.acquireWakeLockNow(ctx);
            ctx.startService(svc);
        } catch (Exception e) {
            Log.w(TAG, "failed to forward notification: " + e.getClass().getSimpleName());
        }
    }

    private static String str(Notification n, String key) {
        try {
            CharSequence cs = n.extras.getCharSequence(key);
            return cs == null ? "" : cs.toString().trim();
        } catch (Exception e) {
            return "";
        }
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) { /* not needed */ }
}
