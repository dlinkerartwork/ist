package com.dlinkerartwork.ist;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.*;
import android.widget.RemoteViews;
import org.json.*;
import java.text.SimpleDateFormat;
import java.util.*;

/** A bounded read-only schedule snapshot. Never schedules an alarm. */
public final class IstWidget extends AppWidgetProvider {
    private static final String PREF="ist_widget_v1";
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE);}
    static boolean valid(JSONObject s,long now){
        if(s==null||!"ist.regional.snapshot.v1".equals(s.optString("schema"))||!"regional".equals(s.optString("mode"))||s.optBoolean("alarmScheduling",true)||s.has("location"))return false;
        long made=s.optLong("generatedAt",-1),expiry=s.optLong("expiresAt",-1);
        return made>=now-2*3600000L&&made<=now+5000&&expiry>now&&expiry<=made+2*3600000L&&s.optJSONArray("events")!=null&&s.optJSONArray("events").length()<=15;
    }
    static void save(Context c,String json,boolean automatic,boolean travel){
        try{
            if(json==null||json.length()>24000)throw new IllegalArgumentException();
            JSONObject s=new JSONObject(json);
            if(!valid(s,System.currentTimeMillis()))throw new IllegalArgumentException();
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
            return valid(s,now)?s:null;
        }catch(Exception e){return null;}
    }
    private static String stamp(long t){
        SimpleDateFormat f=new SimpleDateFormat("HH:mm 'UTC' dd/MM",Locale.ROOT);f.setTimeZone(TimeZone.getTimeZone("UTC"));return f.format(new Date(t));
    }
    static JSONObject next(JSONObject s,long now){
        if(!valid(s,now))return null;
        JSONArray events=s.optJSONArray("events");JSONObject next=null;
        for(int i=0;i<events.length();i++){JSONObject e=events.optJSONObject(i);if(e==null)continue;long at=e.optLong("at",-1);int slot=e.optInt("slot",-1);if(at>=now&&at<s.optLong("expiresAt")&&slot>=0&&slot<5&&(next==null||at<next.optLong("at")))next=e;}
        return next;
    }
    static void refresh(Context c){
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        update(c,m,m.getAppWidgetIds(new ComponentName(c,IstWidget.class)));
    }
    private static void update(Context c,AppWidgetManager m,int[] ids){
        long now=System.currentTimeMillis();JSONObject s=read(c,now),e=next(s,now);
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.ist_widget);
        v.setTextViewText(R.id.widget_title,"IST · Jadwal regional");
        v.setTextViewText(R.id.widget_next,s==null?"Jadwal tidak tersedia":e==null?"Tidak ada salat dalam cakupan":new String[]{"Subuh","Zuhur","Asar","Magrib","Isya"}[e.optInt("slot")]+" · "+e.optString("civil","—"));
        v.setTextViewText(R.id.widget_detail,s==null?"Buka IST untuk memperbarui":e==null?s.optString("zone"):s.optString("zone")+" · "+e.optString("source"));
        v.setTextViewText(R.id.widget_expiry,s==null?"Snapshot lokal, bukan jam live":"Batas data "+stamp(s.optLong("expiresAt"))+" · buka IST untuk memperbarui");
        PendingIntent pi=PendingIntent.getActivity(c,7430,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root,pi);
        for(int id:ids)m.updateAppWidget(id,v);
    }
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){update(c,m,ids);}
}
