package com.dlinkerartwork.ist;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.*;
import java.util.*;
import java.text.SimpleDateFormat;

/** Persist one bounded UTC plan and arm only the next pending instant.
 * All public entry points execute on the process main thread. */
final class PrayerAlarms {
    static final String ACTION="com.dlinkerartwork.ist.PRAYER_DUE";
    private static final String CHANNEL="ist_prayer_native", QUIET="ist_prayer_audio_v1", PREF="ist_prayer_native_v1";
    private static final long DAY=86400000L, LATE=5*60000L;
    private static final int REQUEST=7301;
    private PrayerAlarms(){}
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREF,Context.MODE_PRIVATE);}
    private static AlarmManager manager(Context c){return c.getSystemService(AlarmManager.class);}
    static boolean exact(Context c){return Build.VERSION.SDK_INT<31||manager(c).canScheduleExactAlarms();}
    private static boolean notifications(Context c){
        NotificationManager n=c.getSystemService(NotificationManager.class);
        if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return false;
        NotificationChannel ch=n.getNotificationChannel(CHANNEL);
        return n.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    static void channel(Context c){
        NotificationManager n=c.getSystemService(NotificationManager.class);n.createNotificationChannel(new NotificationChannel(CHANNEL,"Pengingat salat IST (native)",NotificationManager.IMPORTANCE_HIGH));
        NotificationChannel q=new NotificationChannel(QUIET,"Waktu salat dengan audio lokal",NotificationManager.IMPORTANCE_LOW);q.setSound(null,null);n.createNotificationChannel(q);
    }
    private static Intent alarmIntent(Context c){return new Intent(c,PrayerAlarmReceiver.class).setAction(ACTION);}
    private static void cancel(Context c){
        PendingIntent pi=PendingIntent.getBroadcast(c,REQUEST,alarmIntent(c),PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE);
        if(pi!=null){manager(c).cancel(pi);pi.cancel();}
    }
    static void clear(Context c){
        AzanService.stop(c);cancel(c);prefs(c).edit().remove("plan").remove("token").remove("deviceZone").commit();
    }
    private static JSONObject read(Context c){
        try{return new JSONObject(prefs(c).getString("plan",""));}catch(Exception e){return null;}
    }
    private static String deviceZone(){return TimeZone.getDefault().getID();}
    private static boolean staleZone(Context c,JSONObject plan){
        return (plan.optBoolean("travel")&&!TravelService.isActive())||(plan.optBoolean("automatic")&&!deviceZone().equals(prefs(c).getString("deviceZone","")));
    }
    static void zoneChanged(Context c){
        JSONObject p=read(c);if(p!=null&&p.optBoolean("automatic"))clear(c);else restore(c);
    }
    private static boolean isFired(Context c,String id){return prefs(c).getStringSet("fired",Collections.emptySet()).contains(id);}
    private static boolean markFired(Context c,String id){
        Set<String> fired=new HashSet<>(prefs(c).getStringSet("fired",Collections.emptySet()));
        long cutoff=System.currentTimeMillis()-32*DAY;
        fired.removeIf(x->{try{return Long.parseLong(x.substring(x.indexOf('|')+1))<cutoff;}catch(Exception e){return true;}});
        if(fired.contains(id))return false;
        // Preserve deduplication across plan replacement, restart, and modest clock corrections.
        if(fired.size()>=400){clear(c);return false;}
        fired.add(id);return prefs(c).edit().putStringSet("fired",fired).commit();
    }
    static String replace(Context c,String json){
        try{
            if(json==null||json.length()>180000)throw new IllegalArgumentException("plan size");
            JSONObject p=new JSONObject(json);long now=System.currentTimeMillis(),expires=p.getLong("expires");
            if(p.getInt("schema")!=1)throw new IllegalArgumentException("schema");
            boolean automatic=p.getBoolean("automatic"),enabled=p.getBoolean("enabled");
            JSONArray events=p.getJSONArray("events");
            if(!enabled){clear(c);return "Android · alarm nonaktif atau lokasi otomatis belum terkonfirmasi.";}
            if(expires<=now||expires>now+(automatic?DAY:30*DAY)+60000||events.length()>340)throw new IllegalArgumentException("expiry/count");
            long prior=0;Set<String> ids=new HashSet<>();JSONArray valid=new JSONArray();
            for(int i=0;i<events.length();i++){
                JSONObject x=events.getJSONObject(i);long due=x.getLong("due"),prayer=x.getLong("prayer");
                String id=x.getString("id"),title=x.getString("title"),body=x.getString("body"),source=x.getString("source");
                String kind=x.getString("kind");int slot=x.getInt("slot");
                if(!AzanFiles.valid(slot)||!("pre".equals(kind)||"entry".equals(kind))||("entry".equals(kind)?due!=prayer:due>=prayer)||!id.equals(("pre".equals(kind)?"pre:":"")+slot+"|"+prayer))throw new IllegalArgumentException("kind/slot");
                if(due<prior||due>=expires||prayer<due||prayer-due>15*60000L
                        ||!id.matches("(pre:)?[0-4]\\|[0-9]{10,15}")||!id.endsWith("|"+prayer)||!ids.add(id)
                        ||title.length()>160||body.length()>300||source.length()>40)throw new IllegalArgumentException("event");
                prior=due;if(due>now&&!isFired(c,id))valid.put(x);
            }
            p.put("events",valid);p.remove("errors");
            cancel(c);
            if(!prefs(c).edit().putString("plan",p.toString()).putString("token",UUID.randomUUID().toString()).putString("deviceZone",deviceZone()).commit())throw new IllegalStateException("storage");
            return restore(c);
        }catch(Exception e){clear(c);return "Android · rencana alarm ditolak; jadwal lama dibatalkan.";}
    }
    private static String stamp(long t){SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd HH:mm",Locale.ROOT);f.setTimeZone(TimeZone.getTimeZone("UTC"));return f.format(new Date(t))+" UTC";}
    // Status polling must not cancel an alarm already due and queued for delivery.
    static String status(Context c){
        JSONObject p=read(c);long now=System.currentTimeMillis();
        if(p==null)return "Android · tidak ada rencana alarm tersimpan.";
        if(staleZone(c,p)||p.optLong("expires")<=now){clear(c);return "Android · rencana kedaluwarsa/zona berubah; perbarui lokasi.";}
        if(!notifications(c))return "Android · izin notifikasi diperlukan.";
        if(!exact(c))return "Android · izin alarm presisi diperlukan.";
        JSONArray events=p.optJSONArray("events");
        JSONObject first=events==null?null:events.optJSONObject(0);
        if(first==null)return "Android · tidak ada pengingat tersisa; buka aplikasi untuk memperbarui.";
        PendingIntent pi=PendingIntent.getBroadcast(c,REQUEST,alarmIntent(c),PendingIntent.FLAG_NO_CREATE|PendingIntent.FLAG_IMMUTABLE);
        if(pi==null)return restore(c);
        return "Android · "+events.length()+" pengingat native; berikut "+stamp(first.optLong("due"))+"; cakupan hingga "+stamp(p.optLong("expires"))+".";
    }
    static String restore(Context c){
        cancel(c);channel(c);
        JSONObject p=read(c);long now=System.currentTimeMillis();
        if(p==null)return "Android · tidak ada rencana alarm tersimpan.";
        if(staleZone(c,p)||p.optLong("expires")<=now){clear(c);return "Android · rencana kedaluwarsa/zona berubah; buka aplikasi dan perbarui lokasi.";}
        JSONArray events=p.optJSONArray("events");
        if(events==null){clear(c);return "Android · rencana tidak valid.";}
        JSONArray remaining=new JSONArray();
        for(int i=0;i<events.length();i++){
            JSONObject x=events.optJSONObject(i);
            if(x!=null&&x.optLong("due")>now&&!isFired(c,x.optString("id")))remaining.put(x);
        }
        try{p.put("events",remaining);if(!prefs(c).edit().putString("plan",p.toString()).commit())throw new IllegalStateException();}
        catch(Exception e){clear(c);return "Android · gagal menyimpan antrean.";}
        if(remaining.length()==0)return "Android · tidak ada waktu salat valid tersisa; buka aplikasi untuk memperbarui.";
        if(!notifications(c))return "Android · izin notifikasi diperlukan; alarm belum dipasang.";
        if(!exact(c))return "Android · izin alarm presisi diperlukan; alarm belum dipasang.";
        long due=remaining.optJSONObject(0).optLong("due");
        String token=prefs(c).getString("token","");
        if(token.isEmpty()){clear(c);return "Android · token alarm tidak valid.";}
        Intent i=alarmIntent(c).putExtra("token",token).putExtra("due",due);
        PendingIntent pi=PendingIntent.getBroadcast(c,REQUEST,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        try{manager(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,due,pi);}
        catch(SecurityException e){cancel(c);return "Android · izin alarm presisi diperlukan.";}
        catch(RuntimeException e){cancel(c);return "Android · gagal memasang alarm; buka pengaturan.";}
        return "Android · "+remaining.length()+" pengingat native; berikut "+stamp(due)+"; cakupan hingga "+stamp(p.optLong("expires"))+".";
    }
    static void deliver(Context c,Intent intent){
        JSONObject p=read(c);long now=System.currentTimeMillis(),due=intent.getLongExtra("due",-1);
        if(p==null||!prefs(c).getString("token","").equals(intent.getStringExtra("token")))return;
        if(staleZone(c,p)||p.optLong("expires")<=now){clear(c);return;}
        JSONArray events=p.optJSONArray("events");JSONObject first=events==null?null:events.optJSONObject(0);
        if(first==null||first.optLong("due")!=due)return;
        if(now<due){restore(c);return;}
        // A late delivery is not silently represented as an on-time prayer.
        for(int i=0;i<events.length();i++){
            JSONObject x=events.optJSONObject(i);if(x==null)continue;
            long at=x.optLong("due");
            if(at>now)break;
            if(now-at<=LATE&&notifications(c)&&markFired(c,x.optString("id")))post(c,x,now-at);
        }
        restore(c);
    }
    @SuppressWarnings("MissingPermission") private static void post(Context c,JSONObject x,long delay){
        channel(c);
        PendingIntent open=PendingIntent.getActivity(c,REQUEST,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        String body=x.optString("body")+(delay>=60000?" · pengingat terlambat "+(delay/60000)+" menit":"");
        boolean entry="entry".equals(x.optString("kind"));
        int slot=x.optInt("slot",-1);
        boolean custom=entry&&AzanFiles.valid(slot)&&AzanFiles.file(c,slot).isFile();
        boolean started=custom&&AzanService.play(c,slot,false);
        if(custom&&!started)body+=" · audio tidak diputar (volume, izin atau mode senyap/DND).";
        Notification n=new Notification.Builder(c,custom?QUIET:CHANNEL).setSmallIcon(R.drawable.ic_ist).setContentTitle(x.optString("title"))
                .setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
                .setWhen(x.optLong("due")).setShowWhen(true).setContentIntent(open).setAutoCancel(true).build();
        try{c.getSystemService(NotificationManager.class).notify(x.optString("id"),REQUEST,n);}catch(SecurityException ignored){}
    }
}
