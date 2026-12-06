package app.hisaabbol.notiflistener;

import android.content.Intent;
import android.os.Bundle;

import com.facebook.react.HeadlessJsTaskService;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.jstasks.HeadlessJsTaskConfig;

import javax.annotation.Nullable;

public class HBHeadlessTaskService extends HeadlessJsTaskService {
    @Override
    protected @Nullable HeadlessJsTaskConfig getTaskConfig(Intent intent) {
        Bundle extras = intent.getExtras();
        if (extras == null) return null;
        return new HeadlessJsTaskConfig(
            "HBNotification",          // must match HEADLESS_TASK in index.js
            Arguments.fromBundle(extras),
            20000,                     // ms before the task is killed
            true                       // allowed while the app is in the foreground too
        );
    }
}
