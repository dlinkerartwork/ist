package com.dlinkerartwork.ist;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import androidx.webkit.WebViewAssetLoader;
import org.json.*;
import java.util.*;

/** User-started, non-sticky location FGS. All mutation on process main thread. */
public final class TravelService extends Service {
    private static final String CHANNEL="ist_travel_v1",STOP="com.dlinkerartwork.ist.TRAVEL_STOP";
    private static final String HOST="appassets.androidplatform.net", ENTRY="https://"+HOST+"/assets/travel-worker.html";
    private static final int NOTICE=7420;
    private static final long INTERVAL=15*60000L, TIMEOUT=20000L, HORIZON=2*3600000L;
    private static volatile boolean active=false;
    private static volatile String published="{\"active\":false,\"message\":\"Mode perjalanan nonaktif.\"}";
    private static TravelService owner;
    private static String launchToken;
    private final Handler h=new Handler(Looper.getMainLooper());
    private WebView worker;
    private LocationManager manager;
    private LocationListener listener;
    private Runnable timeout;
    private JSONObject input;
    private boolean ready=false,closed=false;
    private long sequence=0;
    private final Runnable next=()->sample();

    static boolean isActive(){return active;}
    static String state(){return published;}
    static boolean allowed(Context c){
        NotificationManager n=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=n.getNotificationChannel(CHANNEL);
        return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED
            &&(Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED)
            &&n.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    private static void publish(boolean on,String msg,JSONObject result){
        try{
            JSONObject x=new JSONObject().put("active",on).put("message",msg);
            if(result!=null&&"accepted".equals(result.optString("status"))){
                x.put("cfg",result.getJSONObject("cfg")).put("last",result.getJSONObject("last"));
            }
            published=x.toString();
        }catch(JSONException e){published="{\"active\":false,\"message\":\"Status perjalanan gagal.\"}";}
    }
    static void start(Context c,String json){
        if(active||owner!=null)return;
        if(!allowed(c)){publish(false,"Aktifkan izin GPS presisi dan notifikasi terlebih dahulu.",null);return;}
        try{
            if(json==null||json.length()>250000)throw new IllegalArgumentException("snapshot");
            JSONObject x=new JSONObject(json);
            if(!"automatic".equals(x.getString("mode"))||!x.getJSONObject("cfg").getBoolean("alarm"))throw new IllegalArgumentException("mode");
            launchToken=UUID.randomUUID().toString();active=true;
            publish(true,"Menyiapkan mode perjalanan; alarm lama dibatalkan.",null);
            PrayerAlarms.clear(c);IstWidget.clear(c);
            c.startForegroundService(new Intent(c,TravelService.class).putExtra("token",launchToken).putExtra("input",json));
        }catch(Exception e){active=false;launchToken=null;publish(false,"Mode perjalanan tidak dapat dimulai.",null);PrayerAlarms.clear(c);}
    }
    static void stop(Context c,String reason){
        if(!active&&owner==null)return;
        active=false;launchToken=null;
        if(owner!=null)owner.closeWorker();
        owner=null;PrayerAlarms.clear(c);IstWidget.clearTravel(c);publish(false,reason,null);
        c.stopService(new Intent(c,TravelService.class));
    }
    static void changed(Context c){
        if(!active)return;
        PrayerAlarms.clear(c);IstWidget.clearTravel(c);
        publish(true,"Waktu/zona perangkat berubah. Memeriksa lokasi kembali.",null);
        if(owner!=null&&owner.ready)owner.sample();
    }
    @Override public IBinder onBind(Intent i){return null;}
    private Notification notice(String msg){
        NotificationManager nm=getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL,"IST · Mode perjalanan",NotificationManager.IMPORTANCE_LOW));
        PendingIntent end=PendingIntent.getService(this,NOTICE,new Intent(this,TravelService.class).setAction(STOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent open=PendingIntent.getActivity(this,NOTICE,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this,CHANNEL).setSmallIcon(R.drawable.ic_ist).setContentTitle("IST · Lokasi perjalanan aktif")
                .setContentText(msg).setStyle(new Notification.BigTextStyle().bigText(msg)).setContentIntent(open)
                .setOngoing(true).setOnlyAlertOnce(true).addAction(new Notification.Action.Builder(null,"Hentikan",end).build()).build();
    }
    private void report(String msg,JSONObject result){
        if(!active||owner!=this||closed)return;
        publish(true,msg,result);
        try{getSystemService(NotificationManager.class).notify(NOTICE,notice(msg));}catch(RuntimeException ignored){}
    }
    @Override public int onStartCommand(Intent i,int flags,int startId){
        if(i!=null&&STOP.equals(i.getAction())){stop(this,"Mode perjalanan dihentikan.");stopSelf();return START_NOT_STICKY;}
        if(!active||i==null||launchToken==null||!launchToken.equals(i.getStringExtra("token"))){stopSelf();return START_NOT_STICKY;}
        if(owner==this)return START_NOT_STICKY;
        owner=this;
        try{
            startForeground(NOTICE,notice("Menyiapkan perhitungan offline…"));
            if(!allowed(this))throw new SecurityException("permission");
            input=new JSONObject(i.getStringExtra("input"));manager=getSystemService(LocationManager.class);
            createWorker();
        }catch(Exception e){stop(this,"Mode perjalanan gagal dimulai. Periksa izin dan pengaturan Android.");}
        return START_NOT_STICKY;
    }
    private boolean local(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&u.getPort()==-1&&u.getPath()!=null&&u.getPath().startsWith("/assets/");}
    private void createWorker(){
        worker=new WebView(this);
        WebSettings s=worker.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(false);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);
        WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        worker.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
                Uri u=req.getUrl();if(local(u)){WebResourceResponse r=loader.shouldInterceptRequest(u);if(r!=null)return r;}
                return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new java.io.ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return true;}
            @Override public void onPageFinished(WebView w,String url){if(ENTRY.equals(url)&&!closed&&!ready){ready=true;sample();}}
            @Override public boolean onRenderProcessGone(WebView w,RenderProcessGoneDetail detail){stop(TravelService.this,"Worker lokasi berhenti. Buka IST untuk memulai ulang.");return true;}
        });
        // No JavaScript interface, storage or arbitrary navigation in this worker.
        worker.loadUrl(ENTRY);
        h.postDelayed(()->{if(!ready&&!closed)stop(this,"Worker lokasi tidak siap.");},30000);
    }
    private void cancelRequest(){
        if(timeout!=null){h.removeCallbacks(timeout);timeout=null;}
        if(listener!=null&&manager!=null){try{manager.removeUpdates(listener);}catch(Exception ignored){}listener=null;}
    }
    private void schedule(){h.removeCallbacks(next);if(!closed&&active&&owner==this)h.postDelayed(next,INTERVAL);}
    private void failure(String msg){cancelRequest();sequence++;PrayerAlarms.clear(this);IstWidget.clearTravel(this);report(msg+" Alarm perjalanan ditangguhkan.",null);schedule();}
    private void sample(){
        if(closed||!active||owner!=this||!ready)return;
        h.removeCallbacks(next);cancelRequest();final long id=++sequence;
        if(!allowed(this)){stop(this,"Izin lokasi/notifikasi tidak tersedia.");return;}
        sampleProvider(id,LocationManager.GPS_PROVIDER);
    }
    @SuppressWarnings("MissingPermission") private void sampleProvider(long id,String provider){
        if(closed||!active||id!=sequence)return;
        cancelRequest();final boolean gps=LocationManager.GPS_PROVIDER.equals(provider);
        final Runnable fallback=()->{if(closed||id!=sequence)return;if(gps)sampleProvider(id,LocationManager.NETWORK_PROVIDER);else failure("Lokasi GPS/jaringan tidak valid atau belum ditemukan.");};
        try{
            if(!manager.isProviderEnabled(provider)){fallback.run();return;}
            listener=new LocationListener(){
                @Override public void onLocationChanged(Location l){if(id!=sequence||closed||listener!=this)return;if(!DeviceFix.usable(l,1000)){fallback.run();return;}cancelRequest();evaluate(id,l);}
                @Override public void onProviderEnabled(String p){}
                @Override public void onProviderDisabled(String p){if(id==sequence&&!closed&&listener==this)fallback.run();}
                @Override public void onStatusChanged(String p,int status,Bundle b){}
            };
            final LocationListener activeListener=listener;
            manager.requestSingleUpdate(provider,listener,Looper.getMainLooper());
            timeout=()->{if(id==sequence&&!closed&&listener==activeListener)fallback.run();};h.postDelayed(timeout,gps?15000:10000);
        }catch(Exception e){fallback.run();}
    }
    private void evaluate(long id,Location l){
        try{
            long now=System.currentTimeMillis(),age=(SystemClock.elapsedRealtimeNanos()-l.getElapsedRealtimeNanos())/1000000;
            if(!l.hasAccuracy()||age<0||age>120000||l.isFromMockProvider()){failure("Fix lokasi tidak valid atau kedaluwarsa.");return;}
            TimeZone z=TimeZone.getDefault();
            JSONObject fix=new JSONObject().put("lat",l.getLatitude()).put("lon",l.getLongitude()).put("accuracy",l.getAccuracy())
                    .put("at",now-age).put("source",LocationManager.GPS_PROVIDER.equals(l.getProvider())?"gps":"network").put("zone",z.getID()).put("tz",z.getOffset(now)/3600000.0);
            final String zone=z.getID();final long fixAt=now-age;
            timeout=()->{if(id==sequence&&!closed)failure("Perhitungan perjalanan timeout.");};h.postDelayed(timeout,TIMEOUT);
            worker.evaluateJavascript("ISTTravel.evaluate("+input.toString()+","+fix.toString()+","+now+")",value->{
                if(closed||owner!=this||id!=sequence||!active)return;
                cancelRequest();
                if(!zone.equals(TimeZone.getDefault().getID())||Math.abs(System.currentTimeMillis()-now)>TIMEOUT+1000){failure("Waktu/zona berubah saat menghitung.");return;}
                try{
                    JSONObject r=new JSONObject(value);
                    if(!"accepted".equals(r.optString("status"))){failure("Lokasi belum dapat dipakai: "+r.optString("status","invalid"));return;}
                    JSONObject plan=r.getJSONObject("plan");
                    if(!plan.getBoolean("automatic")||plan.getLong("expires")>fixAt+HORIZON||plan.getLong("expires")<=System.currentTimeMillis())throw new IllegalArgumentException("expiry");
                    plan.put("travel",true);
                    String result=PrayerAlarms.replace(this,plan.toString());
                    JSONObject widget=r.optJSONObject("widget");
                    if(widget==null)IstWidget.clear(this);else IstWidget.save(this,widget.toString(),true,true);
                    input.put("cfg",r.getJSONObject("cfg")).put("last",r.getJSONObject("last"));
                    report("Lokasi terkonfirmasi · "+result,r);schedule();
                }catch(Exception e){failure("Perhitungan perjalanan tidak valid.");}
            });
        }catch(Exception e){failure("Fix lokasi tidak valid.");}
    }
    private void closeWorker(){
        if(closed)return;closed=true;sequence++;h.removeCallbacksAndMessages(null);cancelRequest();
        if(worker!=null){WebView w=worker;worker=null;try{w.stopLoading();w.destroy();}catch(RuntimeException ignored){}}
        stopForeground(STOP_FOREGROUND_REMOVE);
    }
    @Override public void onDestroy(){
        closeWorker();
        if(owner==this){owner=null;active=false;launchToken=null;PrayerAlarms.clear(this);IstWidget.clearTravel(this);publish(false,"Mode perjalanan berhenti. Buka IST untuk mengaktifkan kembali.",null);}
        super.onDestroy();
    }
}
