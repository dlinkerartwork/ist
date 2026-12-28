package com.dlinkerartwork.ist;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Internal alarm delivery and system restore; no WebView or network. */
public final class PrayerAlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String action=intent.getAction();
        if (PrayerAlarms.ACTION.equals(action)){PrayerAlarms.deliver(context,intent);IstWidget.refresh(context);}
        else if (Intent.ACTION_TIMEZONE_CHANGED.equals(action)){IstWidget.clearAutomatic(context);PrayerAlarms.zoneChanged(context);TravelService.changed(context);}
        else if(Intent.ACTION_TIME_CHANGED.equals(action)&&TravelService.isActive()){IstWidget.clear(context);TravelService.changed(context);}
        else if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED".equals(action)) {
            if(!TravelService.isActive())IstWidget.clearTravel(context);if(Intent.ACTION_TIME_CHANGED.equals(action))IstWidget.clear(context);else IstWidget.refresh(context);PrayerAlarms.restore(context);
        }
    }
}
