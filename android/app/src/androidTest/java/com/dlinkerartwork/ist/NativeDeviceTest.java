package com.dlinkerartwork.ist;
import android.app.*;
import android.content.*;
import android.os.SystemClock;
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
    @Before public void setup(){
        c=InstrumentationRegistry.getInstrumentation().getTargetContext();
        alarm=c.getSharedPreferences("ist_prayer_native_v1",Context.MODE_PRIVATE);
        main(()->{PrayerAlarms.clear(c);IstWidget.clear(c);alarm.edit().clear().commit();});
    }
    @After public void cleanup(){main(()->{PrayerAlarms.clear(c);IstWidget.clear(c);alarm.edit().clear().commit();c.getSystemService(NotificationManager.class).cancelAll();});}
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
    @Test public void widgetStorageExpiryAndIsolation()throws Exception{
        long now=System.currentTimeMillis();
        JSONObject event=new JSONObject().put("slot",1).put("at",now+60000).put("civil","12:00").put("source","solar");
        JSONObject s=new JSONObject().put("schema","ist.regional.snapshot.v1").put("mode","regional").put("alarmScheduling",false).put("generatedAt",now).put("expiresAt",now+120000).put("zone","Asia/Jakarta").put("events",new JSONArray().put(event));
        assertTrue(IstWidget.valid(s,now));assertNotNull(IstWidget.next(s,now));assertNull(IstWidget.next(s,now+120000));
        main(()->{IstWidget.save(c,s.toString(),true,false);assertNotNull(IstWidget.read(c,System.currentTimeMillis()));IstWidget.clearAutomatic(c);assertNull(IstWidget.read(c,System.currentTimeMillis()));});
        s.put("location",new JSONObject());assertFalse(IstWidget.valid(s,now));
        s.remove("location");s.put("alarmScheduling",true);assertFalse(IstWidget.valid(s,now));
    }
}
