package com.dlinkerartwork.ist;
import android.location.Location;
import android.os.SystemClock;
final class DeviceFix {
    static boolean usable(Location l,float limit){
        if(l==null||l.isFromMockProvider()||!l.hasAccuracy()||!Float.isFinite(l.getAccuracy())||l.getAccuracy()<0||l.getAccuracy()>limit)return false;
        long age=(SystemClock.elapsedRealtimeNanos()-l.getElapsedRealtimeNanos())/1000000L;
        return age>=0&&age<=120000&&Double.isFinite(l.getLatitude())&&Math.abs(l.getLatitude())<=90&&Double.isFinite(l.getLongitude())&&Math.abs(l.getLongitude())<=180;
    }
}
