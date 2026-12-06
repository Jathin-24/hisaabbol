package app.hisaabbol.notiflistener;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.telephony.SmsMessage;
import android.util.Log;

import com.facebook.react.HeadlessJsTaskService;

import org.json.JSONObject;

public class HBSmsReceiver extends BroadcastReceiver {
    static final String KEY_ENABLED = "sms_monitoring_enabled";
    private static final String TAG = "HBSmsReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences prefs = context.getSharedPreferences(HBNotificationListenerService.PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_ENABLED, false) || intent == null) return;

        Bundle extras = intent.getExtras();
        Object[] pdus = extras == null ? null : (Object[]) extras.get("pdus");
        if (pdus == null || pdus.length == 0) return;
        String format = extras.getString("format");
        StringBuilder body = new StringBuilder();
        String sender = null;
        long receivedAt = System.currentTimeMillis();
        try {
            for (Object pdu : pdus) {
                SmsMessage message = SmsMessage.createFromPdu((byte[]) pdu, format);
                if (message == null) continue;
                if (sender == null) sender = message.getOriginatingAddress();
                body.append(message.getMessageBody());
                receivedAt = message.getTimestampMillis();
            }
            if (body.length() == 0) return;

            JSONObject sms = new JSONObject();
            sms.put("app", "sms.inbox");
            sms.put("sender", sender == null ? "" : sender);
            sms.put("text", body.toString());
            sms.put("time", Long.toString(receivedAt));

            Intent service = new Intent(context, HBHeadlessTaskService.class);
            service.putExtra("notification", sms.toString());
            HeadlessJsTaskService.acquireWakeLockNow(context);
            context.startService(service);
        } catch (Exception e) {
            Log.w(TAG, "failed to forward incoming SMS: " + e.getClass().getSimpleName());
        }
    }
}
