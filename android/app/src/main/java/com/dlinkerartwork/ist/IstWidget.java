package com.dlinkerartwork.ist;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.*;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import org.json.*;
import java.text.SimpleDateFormat;
import java.util.*;

/** Read-only regional clock. No prayer alarm or background location permission is required. */
public final class IstWidget extends AppWidgetProvider {
    private static final String PREF="ist_widget_v1", ACTION="com.dlinkerartwork.ist.WIDGET_CLOCK_REFRESH";
    private static final long HOUR=3600000L;
    private static BroadcastReceiver ticks;
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE);}
    static boolean valid(JSONObject s,long now,boolean automatic){
        if(s==null||!"ist.widget.clock.v1".equals(s.optString("schema"))||!"regional".equals(s.optString("mode"))||s.optBoolean("alarmScheduling",true)||s.has("location"))return false;
        long made=s.optLong("generatedAt",-1),expiry=s.optLong("expiresAt",-1),horizon=(automatic?2:48)*HOUR;
        JSONArray a=s.optJSONArray("anchors");
        if(made<now-horizon||made>now+5000||expiry<=now||expiry<=made||expiry>made+horizon||a==null||a.length()<2||a.length()>30||s.optString("zone").length()>100)return false;
        long prev=Long.MIN_VALUE;double pm=-Double.MAX_VALUE;
        for(int i=0;i<a.length();i++){
            JSONObject x=a.optJSONObject(i);if(x==null)return false;
            long at=x.optLong("at",-1);double m=x.optDouble("m",Double.NaN);
            if(at<=prev||at<made-3*24*HOUR||at>made+3*24*HOUR||!Double.isFinite(m)||m<=pm||Math.abs(m)>5000||x.optString("name").isEmpty()||x.optString("name").length()>100||x.optString("civil").length()>100||x.optString("source").length()>80||!x.optString("ist").matches("[0-2][0-9]:[0-5][0-9]"))return false;
            prev=at;pm=m;
        }
        return a.optJSONObject(0).optLong("at")<=made&&prev>=expiry&&segment(s,now)>=0;
    }
    static int segment(JSONObject s,long now){
        JSONArray a=s==null?null:s.optJSONArray("anchors");if(a==null)return -1;
        for(int i=0;i<a.length()-1;i++){JSONObject l=a.optJSONObject(i),r=a.optJSONObject(i+1);if(l!=null&&r!=null&&l.optLong("at")<=now&&now<r.optLong("at"))return i;}
        return -1;
    }
    static String clock(JSONObject s,long now){
        int i=segment(s,now);if(i<0)return "—:—";
        JSONArray a=s.optJSONArray("anchors");JSONObject l=a.optJSONObject(i),r=a.optJSONObject(i+1);
        double m=l.optDouble("m")+(now-l.optLong("at"))*(r.optDouble("m")-l.optDouble("m"))/(r.optLong("at")-l.optLong("at"));
        long minute=Math.floorMod((long)Math.floor(m+1e-9),1440);
        return String.format(Locale.ROOT,"%02d:%02d",minute/60,minute%60);
    }
    static JSONObject next(JSONObject s,long now){
        int i=segment(s,now);if(i<0||now>=s.optLong("expiresAt"))return null;
        JSONObject r=s.optJSONArray("anchors").optJSONObject(i+1);
        return r.optLong("at")<s.optLong("expiresAt")?r:null;
    }
    static void save(Context c,String json,boolean automatic,boolean travel){
        try{
            if(json==null||json.length()>24000||travel&&!automatic)throw new IllegalArgumentException();
            JSONObject s=new JSONObject(json);
            if(!valid(s,System.currentTimeMillis(),automatic))throw new IllegalArgumentException();
            if(!prefs(c).edit().putString("snapshot",json).putBoolean("automatic",automatic).putBoolean("travel",travel).commit())throw new IllegalStateException();
            refresh(c);
        }catch(Exception e){clear(c);}
    }
    static void clear(Context c){prefs(c).edit().clear().commit();refresh(c);}
    static void clearAutomatic(Context c){if(prefs(c).getBoolean("automatic",false))clear(c);else refresh(c);}
    static void clearTravel(Context c){if(prefs(c).getBoolean("travel",false))clear(c);}
    static JSONObject read(Context c,long now){
        try{
            if(prefs(c).getBoolean("travel",false)&&!TravelService.isActive())return null;
            JSONObject s=new JSONObject(prefs(c).getString("snapshot",""));
            return valid(s,now,prefs(c).getBoolean("automatic",false))?s:null;
        }catch(Exception e){return null;}
    }
    private static String stamp(long t){
        SimpleDateFormat f=new SimpleDateFormat("HH:mm 'UTC' dd/MM",Locale.ROOT);f.setTimeZone(TimeZone.getTimeZone("UTC"));return f.format(new Date(t));
    }
    private static PendingIntent pending(Context c){
        return PendingIntent.getBroadcast(c,7431,new Intent(c,IstWidget.class).setAction(ACTION),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private static void stopTicks(Context c){
        if(ticks!=null){try{c.getApplicationContext().unregisterReceiver(ticks);}catch(IllegalArgumentException ignored){}ticks=null;}
        c.getSystemService(AlarmManager.class).cancel(pending(c));
    }
    private static void schedule(Context c,JSONObject s,long now,JSONObject e){
        if(s==null){stopTicks(c);return;}
        Context app=c.getApplicationContext();
        if(ticks==null){
            ticks=new BroadcastReceiver(){@Override public void onReceive(Context ctx,Intent intent){refresh(ctx);}};
            IntentFilter filter=new IntentFilter(Intent.ACTION_TIME_TICK);filter.addAction(Intent.ACTION_SCREEN_ON);
            try{if(Build.VERSION.SDK_INT>=33)app.registerReceiver(ticks,filter,Context.RECEIVER_NOT_EXPORTED);else app.registerReceiver(ticks,filter);}catch(Exception ignored){ticks=null;}
        }
        // Inexact, non-wakeup refresh only. Never request exact-alarm access for a widget.
        long due=Math.min((now/60000+1)*60000,s.optLong("expiresAt"));
        if(e!=null)due=Math.min(due,e.optLong("at"));
        c.getSystemService(AlarmManager.class).set(AlarmManager.RTC,Math.max(now+1000,due),pending(c));
    }
    static void refresh(Context c){
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        update(c,m,m.getAppWidgetIds(new ComponentName(c,IstWidget.class)));
    }
    private static void update(Context c,AppWidgetManager m,int[] ids){
        if(ids.length==0){stopTicks(c);return;}
        long now=System.currentTimeMillis();JSONObject s=read(c,now),e=next(s,now);
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.ist_widget);
        v.setTextViewText(R.id.widget_title,"IST");
        v.setTextViewText(R.id.widget_clock,s==null?"—:—":clock(s,now));
        v.setTextViewText(R.id.widget_next,s==null?"Buka IST untuk memperbarui":e==null?"Batas berikut di luar cakupan":e.optString("name")+" · "+e.optString("ist")+" IST");
        v.setTextViewText(R.id.widget_detail,s==null?"Lokasi/jadwal belum valid":e==null?s.optString("zone"):"Lokal "+e.optString("civil")+" · "+s.optString("zone")+" · "+e.optString("source"));
        v.setTextViewText(R.id.widget_expiry,s==null?"Ketuk widget untuk membuka IST":"Jam diperbarui "+stamp(now)+" · berlaku hingga "+stamp(s.optLong("expiresAt"))+(e==null?"":" · minus = batas lewat"));
        v.setViewVisibility(R.id.widget_countdown,e==null?View.GONE:View.VISIBLE);
        v.setChronometerCountDown(R.id.widget_countdown,true);
        v.setChronometer(R.id.widget_countdown,e==null?SystemClock.elapsedRealtime():SystemClock.elapsedRealtime()+Math.max(0,e.optLong("at")-now),"Tersisa %s (nyata)",e!=null);
        PendingIntent pi=PendingIntent.getActivity(c,7430,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root,pi);
        for(int id:ids)m.updateAppWidget(id,v);
        schedule(c,s,now,e);
    }
    @Override public void onReceive(Context c,Intent i){super.onReceive(c,i);if(ACTION.equals(i.getAction()))refresh(c);}
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){refresh(c);}
    @Override public void onDisabled(Context c){stopTicks(c);super.onDisabled(c);}
}
