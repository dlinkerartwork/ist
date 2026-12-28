package com.dlinkerartwork.ist;
import android.app.*;
import android.content.*;
import android.os.SystemClock;
import android.content.res.AssetFileDescriptor;
import android.media.MediaMetadataRetriever;
import java.io.FileOutputStream;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.*;
import org.junit.*;
import org.junit.runner.RunWith;
import java.util.*;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class NativeDeviceTest {
    private Context c;
    private SharedPreferences alarm;
    private int priorVolume;
    @Before public void setup(){
        c=InstrumentationRegistry.getInstrumentation().getTargetContext();
        alarm=c.getSharedPreferences("ist_prayer_native_v1",Context.MODE_PRIVATE);
        priorVolume=AzanFiles.volume(c,1);AzanFiles.volume(c,1,0); // No full azan during synthetic alarm delivery.
        main(()->{PrayerAlarms.clear(c);IstWidget.clear(c);alarm.edit().clear().commit();});
    }
    @After public void cleanup(){main(()->{PrayerAlarms.clear(c);IstWidget.clear(c);alarm.edit().clear().commit();c.getSystemService(NotificationManager.class).cancelAll();AzanFiles.volume(c,1,priorVolume);});}
    private void main(Runnable r){InstrumentationRegistry.getInstrumentation().runOnMainSync(r);}
    private JSONObject plan(long due,boolean travel)throws Exception{
        JSONObject event=new JSONObject().put("id","1|"+due).put("due",due).put("prayer",due).put("slot",1).put("kind","entry").put("title","IST emulator test").put("body","Synthetic notification, not prayer time").put("source","solar");
        return new JSONObject().put("schema",1).put("enabled",true).put("automatic",travel).put("travel",travel).put("expires",due+120000).put("events",new JSONArray().put(event));
    }
    @Test public void actualAlarmDeliveryAndRestore()throws Exception{
        assertTrue("Exact alarm appop required",PrayerAlarms.exact(c));
        assertTrue("Notification permission required",c.getSystemService(NotificationManager.class).areNotificationsEnabled());
        long due=System.currentTimeMillis()+10000;
        String json=plan(due,false).toString();
        main(()->{String status=PrayerAlarms.replace(c,json);assertTrue(status,status.contains("1 pengingat native"));assertTrue(PrayerAlarms.restore(c).contains("1 pengingat native"));});
        String id="1|"+due;
        long end=SystemClock.elapsedRealtime()+45000;
        while(SystemClock.elapsedRealtime()<end&&!alarm.getStringSet("fired",Collections.emptySet()).contains(id))SystemClock.sleep(250);
        assertTrue("Real AlarmManager broadcast did not fire",alarm.getStringSet("fired",Collections.emptySet()).contains(id));
        assertEquals(1,alarm.getStringSet("fired",Collections.emptySet()).size());
        main(()->{PrayerAlarms.replace(c,json);assertFalse(PrayerAlarms.status(c).contains("1 pengingat native"));});
    }
    @Test public void expiredTravelCannotRestore()throws Exception{
        assertFalse(TravelService.isActive());
        String json=plan(System.currentTimeMillis()+60000,true).toString();
        main(()->{PrayerAlarms.replace(c,json);assertFalse(alarm.contains("plan"));});
    }
    @Test public void defaultAzanSelection()throws Exception{
        assertEquals("Adzan_Subuh.mp3",AzanFiles.defaultName(0));
        for(int n=1;n<5;n++)assertEquals("Adzan.mp3",AzanFiles.defaultName(n));
        assertEquals(AzanFiles.hasDefault(c,0),AzanFiles.hasDefault(c,1));
        boolean bundled=AzanFiles.hasDefault(c,0);
        for(int n=0;n<5;n++){assertFalse("Fresh emulator must not have custom audio",AzanFiles.file(c,n).exists());assertEquals(bundled?"default":"none",AzanFiles.source(c,n));}
        if(bundled)for(int n=0;n<2;n++){
            try(AssetFileDescriptor fd=AzanFiles.openDefault(c,n)){
                MediaMetadataRetriever m=new MediaMetadataRetriever();
                try{m.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
                    assertEquals("yes",m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO));
                    long ms=Long.parseLong(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
                    android.util.Log.i("ISTSmoke","Android MP3 metadata slot="+n+" duration="+ms+" ms; original SHA256 verified in build");
                    assertTrue("Android metadata duration must be positive and bounded: "+ms,ms>0&&ms<=AzanFiles.MAX_MS);
                }finally{m.release();}
                android.media.MediaPlayer player=new android.media.MediaPlayer();try{player.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());player.prepare();assertTrue("Native MP3 player duration",player.getDuration()>0&&player.getDuration()<=AzanFiles.MAX_MS);}finally{player.release();}
            }
        }
        // Synthetic private slot checks selection only, not decoding.
        try{
            try(FileOutputStream out=new FileOutputStream(AzanFiles.file(c,0))){out.write(new byte[]{1,2,3});}
            assertEquals("custom",AzanFiles.source(c,0));assertEquals(bundled?"default":"none",AzanFiles.source(c,1));
        }finally{AzanFiles.remove(c,0);}
        assertEquals(bundled?"default":"none",AzanFiles.source(c,0));
        assertFalse(AzanFiles.available(c,1)); // relative volume zero suppresses all audio
    }
    @Test public void networkFixAndTransparentWidget(){
        android.location.Location l=new android.location.Location(android.location.LocationManager.NETWORK_PROVIDER);
        l.setLatitude(-6.9);l.setLongitude(110.4);l.setAccuracy(250);l.setElapsedRealtimeNanos(SystemClock.elapsedRealtimeNanos());
        assertTrue(DeviceFix.usable(l,1000));l.setAccuracy(5000);assertFalse(DeviceFix.usable(l,1000));assertTrue(DeviceFix.usable(l,100000));
        l.setElapsedRealtimeNanos(SystemClock.elapsedRealtimeNanos()-121000000000L);assertFalse(DeviceFix.usable(l,100000));
        main(()->{android.view.View v=android.view.LayoutInflater.from(c).inflate(R.layout.ist_widget,null);
            assertTrue(v.getBackground() instanceof android.graphics.drawable.ColorDrawable);
            assertEquals(0,android.graphics.Color.alpha(((android.graphics.drawable.ColorDrawable)v.getBackground()).getColor()));});
    }
    @Test public void bundledWorldwideGeography()throws Exception{
        GeoDatabase g=new GeoDatabase(c);JSONObject m=g.catalog();
        assertNotNull("Full geography catalog must be packaged",m);assertTrue(m.getJSONArray("countries").length()>=240);assertTrue(m.getLong("total_places")>=5000000);
        for(String[] q:new String[][]{{"ID","Jakarta"},{"GB","London"},{"JP","Tokyo"},{"US","New York"}}){
            JSONArray rows=g.search(q[0],q[1],"").getJSONArray("rows");assertTrue("No match for "+q[0]+":"+q[1],rows.length()>0);
            for(int i=0;i<rows.length();i++){JSONObject r=rows.getJSONObject(i);assertTrue(Math.abs(r.getDouble("lat"))<=90);assertTrue(Math.abs(r.getDouble("lon"))<=180);}
        }
        assertEquals(0,g.search("ID","a","").getJSONArray("rows").length());
    }
    @Test public void widgetStorageExpiryAndIsolation()throws Exception{
        long now=System.currentTimeMillis();
        JSONObject left=new JSONObject().put("at",now-60000).put("m",240).put("name","Subuh").put("civil","04:20").put("ist","04:00").put("source","solar");
        JSONObject right=new JSONObject().put("at",now+60000).put("m",330).put("name","Terbit").put("civil","05:30").put("ist","05:30").put("source","solar");
        JSONObject third=new JSONObject().put("at",now+240000).put("m",360).put("name","Duha").put("civil","05:33").put("ist","06:00").put("source","solar-estimate");
        JSONObject s=new JSONObject().put("schema","ist.widget.clock.v1").put("mode","regional").put("alarmScheduling",false).put("generatedAt",now).put("expiresAt",now+120000).put("zone","Asia/Jakarta").put("anchors",new JSONArray().put(left).put(right).put(third));
        assertTrue(IstWidget.valid(s,now,true));assertEquals("04:45",IstWidget.clock(s,now));assertEquals("Terbit",IstWidget.next(s,now).getString("name"));
        assertEquals("05:30",IstWidget.clock(s,now+60000));assertNull(IstWidget.next(s,now+60000));assertNull(IstWidget.next(s,now+120000));
        main(()->{IstWidget.save(c,s.toString(),true,false);assertNotNull(IstWidget.read(c,System.currentTimeMillis()));IstWidget.clearAutomatic(c);assertNull(IstWidget.read(c,System.currentTimeMillis()));});
        s.put("location",new JSONObject());assertFalse(IstWidget.valid(s,now,true));
        s.remove("location");s.put("alarmScheduling",true);assertFalse(IstWidget.valid(s,now,true));
        s.put("alarmScheduling",false);s.put("expiresAt",now+3*3600000L);assertFalse(IstWidget.valid(s,now,true));
        s.put("expiresAt",now+120000);right.put("m",200);assertFalse(IstWidget.valid(s,now,true));
        main(()->{android.view.View v=android.view.LayoutInflater.from(c).inflate(R.layout.ist_widget,null);assertTrue(v.findViewById(R.id.widget_countdown) instanceof android.widget.Chronometer);assertNotNull(v.findViewById(R.id.widget_clock));});
    }
}
