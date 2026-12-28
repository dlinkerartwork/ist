package com.dlinkerartwork.ist;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.*;
import android.location.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONObject;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity implements SensorEventListener {
    private static final String HOST="appassets.androidplatform.net", ENTRY="https://"+HOST+"/assets/index.html", CHANNEL="ist_prayer_foreground";
    private static final int GPS=11, NOTIFY=12, OPEN=13, SAVE=14, AZAN=15;
    private int azanImportSlot=-1;
    private boolean azanCopying=false;
    private WebView web;
    private GeoDatabase geography;
    private final java.util.concurrent.ExecutorService geoWorker=java.util.concurrent.Executors.newSingleThreadExecutor();
    private Handler handler=new Handler(Looper.getMainLooper());
    private LocationManager locations;
    private LocationListener listener;
    private Runnable timeout;
    private Location measured;
    private int locationId=-1;
    private boolean locationPermissionPending=false,networkOnly=false,manualLocation=false;
    private SensorManager sensors;
    private Sensor rotation;
    private boolean compass=false,resumed=false;
    private long lastHeading=0;
    private ValueCallback<Uri[]> chooser;
    private String pendingText;
    private int noticeId=0;

    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        geography=new GeoDatabase(this);
        locations=(LocationManager)getSystemService(LOCATION_SERVICE);
        sensors=(SensorManager)getSystemService(SENSOR_SERVICE);
        rotation=sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        NotificationManager nm=getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Tes notifikasi IST",NotificationManager.IMPORTANCE_DEFAULT));
        PrayerAlarms.channel(this);
        FrameLayout frame=new FrameLayout(this);frame.setBackgroundColor(Color.rgb(11,22,38));
        web=new WebView(this);frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((v,insets)->{
            if(Build.VERSION.SDK_INT>=30){android.graphics.Insets a=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());v.setPadding(a.left,a.top,a.right,a.bottom);}
            else v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        frame.requestApplyInsets();
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setMediaPlaybackRequiresUserGesture(true);
        WebViewAssetLoader assets=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
                Uri u=request.getUrl();
                if(local(u)){WebResourceResponse r=assets.shouldInterceptRequest(u);if(r!=null)return r;}
                return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",java.util.Collections.emptyMap(),new java.io.ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
                Uri u=request.getUrl();if(local(u))return false;
                if(request.isForMainFrame()&&request.hasGesture()&&"https".equals(u.getScheme()))try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException ignored){}
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);chooser=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
                if(params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE)i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
                try{startActivityForResult(i,OPEN);}catch(ActivityNotFoundException e){chooser.onReceiveValue(null);chooser=null;}
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest req){req.deny();}
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){cb.invoke(origin,false,false);}
        });
        web.addJavascriptInterface(new Bridge(),"ISTAndroid");
        web.loadUrl(ENTRY);
    }
    private boolean local(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&u.getPort()==-1&&u.getPath()!=null&&u.getPath().startsWith("/assets/");}
    private void js(String call){if(web!=null&&local(Uri.parse(web.getUrl()==null?"":web.getUrl())))web.evaluateJavascript(call,null);}
    private void emit(String method,String text){js("window.ISTNative && window.ISTNative."+method+"("+JSONObject.quote(text)+")");}
    private void toast(String text){Toast.makeText(this,text,Toast.LENGTH_SHORT).show();}
    private class Bridge {
        @JavascriptInterface public String geoCatalog(){try{JSONObject m=geography.catalog();return m==null?"null":m.toString();}catch(Exception e){return "{\"error\":\"Database geografis tidak dapat dibaca.\"}";}}
        @JavascriptInterface public void geoSearch(int id,String country,String query,String admin){
            if(id<=0||country==null||query==null||admin==null||query.length()>100||admin.length()>100)return;
            try{geoWorker.execute(()->{
                String result;
                try{result=geography.search(country,query,admin).toString();}
                catch(Exception e){result="{\"error\":\"Pencarian geografis gagal. Periksa ruang penyimpanan atau database.\"}";}
                final String payload=result;runOnUiThread(()->js("window.ISTNativeGeoResult && window.ISTNativeGeoResult("+id+","+JSONObject.quote(payload)+")"));
            });}catch(java.util.concurrent.RejectedExecutionException ignored){}
        }
        @JavascriptInterface public void requestTrackedLocation(int id,boolean prompt,boolean networkOnly,boolean manual){runOnUiThread(()->{
            if(id<0)return;
            if(locationPermissionPending){locationFailure(id,"Permintaan izin lokasi masih berlangsung.",false);return;}
            stopLocation();locationId=id;MainActivity.this.networkOnly=networkOnly;manualLocation=manual;
            if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED&&checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){
                if(!prompt){finishLocationError("Izin lokasi belum diberikan. Tekan Perbarui lokasi.",true);return;}
                locationPermissionPending=true;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},GPS);
            }else locate();
        });}
        @JavascriptInterface public void startCompass(double lat,double lon){runOnUiThread(()->beginCompass(lat,lon));}
        @JavascriptInterface public void stopCompass(){runOnUiThread(()->endCompass());}
        @JavascriptInterface public void requestNotifications(){runOnUiThread(()->{
            if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY);else notificationStatus();
        });}
        @JavascriptInterface public void widgetSnapshot(String snapshot,boolean automatic){runOnUiThread(()->{if(!TravelService.isActive())IstWidget.save(MainActivity.this,snapshot,automatic,false);});}
        @JavascriptInterface public void clearWidgetSnapshot(){runOnUiThread(()->{if(!TravelService.isActive())IstWidget.clear(MainActivity.this);});}
        @JavascriptInterface public String travelState(){return TravelService.state();}
        @JavascriptInterface public void startTravel(String snapshot){runOnUiThread(()->{if(resumed)TravelService.start(MainActivity.this,snapshot);});}
        @JavascriptInterface public void stopTravel(){runOnUiThread(()->TravelService.stop(MainActivity.this,"Mode perjalanan dihentikan."));}
        @JavascriptInterface public void replaceAlarmPlan(String plan){runOnUiThread(()->{if(!TravelService.isActive())emit("alarmPlanStatus",PrayerAlarms.replace(MainActivity.this,plan));});}
        @JavascriptInterface public void clearAlarmPlan(){runOnUiThread(()->{if(TravelService.isActive())return;PrayerAlarms.clear(MainActivity.this);emit("alarmPlanStatus","Android · rencana alarm dibatalkan.");});}
        @JavascriptInterface public void refreshAlarmStatus(){runOnUiThread(()->emit("alarmPlanStatus",PrayerAlarms.status(MainActivity.this)));}
        @JavascriptInterface public void requestExactAlarm(){runOnUiThread(()->{if(Build.VERSION.SDK_INT>=31&&!PrayerAlarms.exact(MainActivity.this)){try{startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}catch(ActivityNotFoundException e){emit("alarmPlanStatus","Buka pengaturan Alarm & pengingat Android.");}}else emit("alarmPlanStatus",PrayerAlarms.restore(MainActivity.this));});}
        @JavascriptInterface public void azanInfo(int slot){runOnUiThread(()->sendAzanInfo(slot));}
        @JavascriptInterface public void azanVolume(int slot,int value){runOnUiThread(()->{AzanFiles.volume(MainActivity.this,slot,value);sendAzanInfo(slot);});}
        @JavascriptInterface public void importAzan(int slot){runOnUiThread(()->{
            if(!resumed||!AzanFiles.valid(slot)||azanImportSlot>=0||azanCopying)return;
            azanImportSlot=slot;
            try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("audio/*").addCategory(Intent.CATEGORY_OPENABLE),AZAN);}
            catch(ActivityNotFoundException e){azanImportSlot=-1;emit("azanStatus","Pemilih audio tidak tersedia.");}
        });}
        @JavascriptInterface public void removeAzan(int slot){runOnUiThread(()->{
            if(!AzanFiles.valid(slot)||azanCopying)return;
            AzanService.stop(MainActivity.this);AzanFiles.remove(MainActivity.this,slot);sendAzanInfo(slot);emit("azanStatus",AzanFiles.hasDefault(MainActivity.this,slot)?"Audio pilihan dihapus; kembali ke azan bawaan.":"Audio pilihan dihapus; azan bawaan belum tersedia.");
        });}
        @JavascriptInterface public void testAzan(int slot){runOnUiThread(()->{
            if(!resumed)return;
            emit("azanStatus",AzanService.play(MainActivity.this,slot,true)?"Permintaan tes audio dikirim.":"Audio tidak tersedia atau volume/izin/mode senyap/DND memblokir pemutaran.");
        });}
        @JavascriptInterface public void stopAzan(){runOnUiThread(()->{AzanService.stop(MainActivity.this);emit("azanStatus","Audio dihentikan.");});}
        @JavascriptInterface public void notifyPrayer(String title,String text){runOnUiThread(()->{
            if(!resumed||title==null||text==null||title.length()>160||text.length()>300)return;
            postNotice(title,text);
        });}
        @JavascriptInterface public void saveText(String name,String content,String mime){runOnUiThread(()->{
            if(pendingText!=null){toast("Penyimpanan lain masih berlangsung.");return;}
            if(name==null||!name.matches("[A-Za-z0-9_.-]{1,100}")||content==null||content.length()>500000||!(name.endsWith(".csv")||name.endsWith(".ics")||name.endsWith(".json"))){toast("File ekspor tidak valid.");return;}
            pendingText=content;
            Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(name.endsWith(".json")?"application/json":name.endsWith(".csv")?"text/csv":"text/calendar").putExtra(Intent.EXTRA_TITLE,name);
            try{startActivityForResult(i,SAVE);}catch(ActivityNotFoundException e){pendingText=null;toast("Penyimpanan file tidak tersedia.");}
        });}
        @JavascriptInterface public void keepScreen(boolean on){runOnUiThread(()->{if(on)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);});}
        @JavascriptInterface public void ready(boolean ok){if(ok)android.util.Log.i("ISTSmoke","Shared engine ready");}
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
        super.onRequestPermissionsResult(code,permissions,grants);
        if(code==GPS){locationPermissionPending=false;if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED)locate();else finishLocationError("Izin lokasi ditolak; gunakan preset/manual.",true);}
        if(code==NOTIFY){notificationStatus();emit("alarmPlanStatus",PrayerAlarms.restore(this));}
    }
    private void stopLocation(){if(timeout!=null){handler.removeCallbacks(timeout);timeout=null;}if(listener!=null){try{locations.removeUpdates(listener);}catch(Exception ignored){}listener=null;}}
    private void locationFailure(int id,String msg,boolean denied){js("window.ISTNative && window.ISTNative.locationError("+JSONObject.quote(msg)+","+id+","+denied+")");}
    private void finishLocationError(String msg,boolean denied){int id=locationId;stopLocation();locationId=-1;if(id>=0)locationFailure(id,msg,denied);}
    private void locate(){
        stopLocation();if(locationId<0)return;
        boolean fine=checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;
        locateProvider(!networkOnly&&fine?LocationManager.GPS_PROVIDER:LocationManager.NETWORK_PROVIDER);
    }
    @SuppressWarnings("MissingPermission") private void locateProvider(String provider){
        stopLocation();if(locationId<0)return;final int id=locationId;
        final boolean gps=LocationManager.GPS_PROVIDER.equals(provider);
        final Runnable fallback=()->{if(locationId!=id)return;if(gps)locateProvider(LocationManager.NETWORK_PROVIDER);else finishLocationError("Lokasi GPS/jaringan tidak tersedia atau kurang akurat. Cari kota atau gunakan QR.",false);};
        try{
            if(!locations.isProviderEnabled(provider)){fallback.run();return;}
            listener=new LocationListener(){
                @Override public void onProviderEnabled(String p){}
                @Override public void onProviderDisabled(String p){if(listener==this&&locationId==id)fallback.run();}
                @Override public void onStatusChanged(String p,int status,Bundle extras){}
                @Override public void onLocationChanged(Location l){
                    if(listener!=this||locationId!=id)return;
                    if(!DeviceFix.usable(l,gps||!manualLocation?1000:100000)){fallback.run();return;}
                    stopLocation();locationId=-1;measured=l;
                    js("window.ISTNative && window.ISTNative.location("+l.getLatitude()+","+l.getLongitude()+","+l.getAccuracy()+","+id+","+JSONObject.quote(gps?"gps":"network")+")");
                }
            };
            final LocationListener activeListener=listener;
            locations.requestSingleUpdate(provider,listener,Looper.getMainLooper());
            timeout=()->{if(locationId==id&&listener==activeListener)fallback.run();};handler.postDelayed(timeout,gps?15000:10000);
        }catch(Exception e){fallback.run();}
    }
    private void beginCompass(double lat,double lon){
        endCompass();
        if(!resumed||rotation==null){emit("compassError","Sensor orientasi tidak tersedia.");return;}
        if(measured==null||!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||System.currentTimeMillis()-measured.getTime()>3600000){emit("compassError","Ambil lokasi GPS terbaru lalu simpan sebelum memakai kompas.");return;}
        float[] distance=new float[1];Location.distanceBetween(lat,lon,measured.getLatitude(),measured.getLongitude(),distance);
        if(distance[0]>1000||!measured.hasAccuracy()||measured.getAccuracy()>1000){emit("compassError","Kompas memerlukan lokasi fisik yang cukup akurat, bukan kota jarak jauh.");return;}
        compass=sensors.registerListener(this,rotation,SensorManager.SENSOR_DELAY_UI);if(!compass)emit("compassError","Sensor gagal diaktifkan.");
    }
    private void endCompass(){compass=false;if(sensors!=null)sensors.unregisterListener(this);}
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy){if(compass&&accuracy<SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM)emit("compassError","Akurasi rendah; jauhkan magnet dan kalibrasi perangkat.");}
    @Override public void onSensorChanged(SensorEvent e){
        if(!compass||!resumed||measured==null||SystemClock.elapsedRealtime()-lastHeading<200)return;
        lastHeading=SystemClock.elapsedRealtime();
        if(e.accuracy<SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM){emit("compassError","Akurasi rendah; kalibrasi perangkat.");return;}
        float[] r=new float[9],adjusted=new float[9],o=new float[3];
        SensorManager.getRotationMatrixFromVector(r,e.values);
        int screen=getWindowManager().getDefaultDisplay().getRotation(),x=SensorManager.AXIS_X,y=SensorManager.AXIS_Y;
        if(screen==Surface.ROTATION_90){x=SensorManager.AXIS_Y;y=SensorManager.AXIS_MINUS_X;}else if(screen==Surface.ROTATION_180){x=SensorManager.AXIS_MINUS_X;y=SensorManager.AXIS_MINUS_Y;}else if(screen==Surface.ROTATION_270){x=SensorManager.AXIS_MINUS_Y;y=SensorManager.AXIS_X;}
        if(!SensorManager.remapCoordinateSystem(r,x,y,adjusted))return;SensorManager.getOrientation(adjusted,o);
        if(Math.abs(o[1])>0.45||Math.abs(o[2])>0.45){emit("compassError","Letakkan ponsel mendatar.");return;}
        GeomagneticField field=new GeomagneticField((float)measured.getLatitude(),(float)measured.getLongitude(),(float)measured.getAltitude(),System.currentTimeMillis());
        double heading=(Math.toDegrees(o[0])+field.getDeclination()+360)%360;
        js("window.ISTNative && window.ISTNative.heading("+heading+")");
    }
    private void sendAzanInfo(int slot){if(AzanFiles.valid(slot))js("window.ISTNative && window.ISTNative.azanInfo("+slot+","+JSONObject.quote(AzanFiles.name(this,slot))+","+AzanFiles.volume(this,slot)+","+JSONObject.quote(AzanFiles.source(this,slot))+")");}
    private void notificationStatus(){emit("notificationStatus",getSystemService(NotificationManager.class).areNotificationsEnabled()?"Notifikasi Android diizinkan.":"Notifikasi dinonaktifkan di pengaturan Android.");}
    private void postNotice(String title,String body){
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
        if(!getSystemService(NotificationManager.class).areNotificationsEnabled())return;
        PendingIntent pi=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n=new Notification.Builder(this,CHANNEL).setSmallIcon(com.dlinkerartwork.ist.R.drawable.ic_ist).setContentTitle(title).setContentText(body).setContentIntent(pi).setAutoCancel(true).build();
        getSystemService(NotificationManager.class).notify(++noticeId,n);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(request==OPEN&&chooser!=null){java.util.ArrayList<Uri> chosen=new java.util.ArrayList<>();if(result==RESULT_OK&&data!=null&&data.getClipData()!=null){android.content.ClipData clip=data.getClipData();for(int n=0;n<clip.getItemCount()&&n<1000;n++){Uri u=clip.getItemAt(n).getUri();if(u!=null&&"content".equals(u.getScheme()))chosen.add(u);}}else if(uri!=null&&"content".equals(uri.getScheme()))chosen.add(uri);chooser.onReceiveValue(chosen.isEmpty()?null:chosen.toArray(new Uri[0]));chooser=null;}
        if(request==AZAN){
            int slot=azanImportSlot;azanImportSlot=-1;
            if(uri!=null&&AzanFiles.valid(slot)&&"content".equals(uri.getScheme())&&!azanCopying){
                azanCopying=true;emit("azanStatus","Menyalin audio…");
                Context app=getApplicationContext();
                new Thread(()->{
                    String msg;
                    try{AzanFiles.copy(app,slot,uri);msg="Audio tersimpan offline.";}
                    catch(Exception e){msg="Impor gagal; audio sebelumnya dipertahankan. Gunakan audio maksimum 20 MiB/10 menit.";}
                    final String status=msg;
                    runOnUiThread(()->{azanCopying=false;sendAzanInfo(slot);emit("azanStatus",status);});
                },"ist-azan-import").start();
            }
        }
        if(request==SAVE){String text=pendingText;pendingText=null;if(uri!=null&&text!=null&&"content".equals(uri.getScheme()))try(OutputStream out=getContentResolver().openOutputStream(uri,"w")){if(out==null)throw new java.io.IOException();out.write(text.getBytes(StandardCharsets.UTF_8));toast("File tersimpan.");}catch(Exception e){toast("Gagal menyimpan file.");}}
    }
    @Override protected void onResume(){super.onResume();resumed=true;if(web!=null){web.onResume();js("window.ISTNative && window.ISTNative.locationResume && window.ISTNative.locationResume()");}}
    @Override protected void onPause(){resumed=false;endCompass();js("window.ISTNative && window.ISTNative.compassError('Kompas dijeda; aktifkan kembali.')");if(!locationPermissionPending&&locationId>=0)finishLocationError("Lokasi dijeda saat aplikasi tidak aktif.",false);if(web!=null)web.onPause();super.onPause();}
    @Override public void onBackPressed(){js("if(document.getElementById('dialog').open){document.getElementById('dialog').close()}else{openTab('home')}");}
    @Override protected void onDestroy(){geoWorker.shutdownNow();stopLocation();endCompass();if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}if(web!=null){web.removeJavascriptInterface("ISTAndroid");web.destroy();web=null;}super.onDestroy();}
}
