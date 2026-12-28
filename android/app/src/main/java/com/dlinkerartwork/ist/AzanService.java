package com.dlinkerartwork.ist;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;

/** Non-sticky playback only on explicit test or user-enabled entry alarm. */
public final class AzanService extends Service {
    private static final String CHANNEL="ist_azan_playback_v1";
    private static final int ID=7410;
    static final String STOP="com.dlinkerartwork.ist.STOP_AZAN";
    private MediaPlayer player;
    private AudioFocusRequest focus;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final Runnable timeout=()->stopSelf();
    private boolean failed=false;
    static boolean permitted(Context c){
        AudioManager a=c.getSystemService(AudioManager.class);
        NotificationManager n=c.getSystemService(NotificationManager.class);
        // Deliberately conservative: do not bypass silent/vibrate or any DND mode.
        return a.getRingerMode()==AudioManager.RINGER_MODE_NORMAL
                &&a.getStreamVolume(AudioManager.STREAM_ALARM)>0
                &&n.getCurrentInterruptionFilter()==NotificationManager.INTERRUPTION_FILTER_ALL
                &&n.areNotificationsEnabled();
    }
    static boolean play(Context c,int slot,boolean test){
        if(!AzanFiles.available(c,slot)||!permitted(c))return false;
        try{c.startForegroundService(new Intent(c,AzanService.class).putExtra("slot",slot).putExtra("test",test));return true;}
        catch(RuntimeException e){return false;}
    }
    static void stop(Context c){c.stopService(new Intent(c,AzanService.class));}
    @Override public IBinder onBind(Intent i){return null;}
    private Notification notification(String text,boolean ongoing){
        NotificationManager n=getSystemService(NotificationManager.class);
        NotificationChannel ch=new NotificationChannel(CHANNEL,"Pemutaran audio azan IST",NotificationManager.IMPORTANCE_LOW);
        ch.setSound(null,null);n.createNotificationChannel(ch);
        PendingIntent stop=PendingIntent.getService(this,ID,new Intent(this,AzanService.class).setAction(STOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent open=PendingIntent.getActivity(this,ID,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this,CHANNEL).setSmallIcon(R.drawable.ic_ist).setContentTitle("IST · Audio azan")
                .setContentText(text).setOngoing(ongoing).setOnlyAlertOnce(true).setContentIntent(open)
                .addAction(new Notification.Action.Builder(null,"Hentikan",stop).build()).build();
    }
    @Override public int onStartCommand(Intent i,int flags,int startId){
        if(i!=null&&STOP.equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
        release();failed=false;
        try{
            startForeground(ID,notification("Menyiapkan audio…",true));
            int slot=i==null?-1:i.getIntExtra("slot",-1);
            if(!AzanFiles.available(this,slot)||!permitted(this)){stopSelf();return START_NOT_STICKY;}
            AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
            AudioManager am=getSystemService(AudioManager.class);
            focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attrs)
                    .setWillPauseWhenDucked(true).setOnAudioFocusChangeListener(change->{if(change<0)stopSelf();},handler).build();
            if(am.requestAudioFocus(focus)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED){failure();return START_NOT_STICKY;}
            final MediaPlayer p=new MediaPlayer();player=p;
            p.setAudioAttributes(attrs);p.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);
            p.setDataSource(AzanFiles.file(this,slot).getAbsolutePath());
            float v=AzanFiles.volume(this,slot)/100f;p.setVolume(v,v);p.setLooping(false);
            p.setOnPreparedListener(m->{if(player!=m)return;try{
                if(!permitted(this)||m.getDuration()<=0||m.getDuration()>AzanFiles.MAX_MS){stopSelf();return;}
                m.start();getSystemService(NotificationManager.class).notify(ID,notification((i.getBooleanExtra("test",false)?"Tes audio · ":"")+new String[]{"Subuh","Zuhur","Asar","Magrib","Isya"}[slot],true));
            }catch(RuntimeException e){failure();}});
            p.setOnCompletionListener(m->{if(player==m)stopSelf();});
            p.setOnErrorListener((m,w,e)->{if(player==m)failure();return true;});
            handler.postDelayed(timeout,AzanFiles.MAX_MS+15000);p.prepareAsync();
        }catch(Exception e){failure();}
        return START_NOT_STICKY;
    }
    private void failure(){
        failed=true;stopSelf();
    }
    private void release(){
        handler.removeCallbacks(timeout);if(player!=null){try{player.release();}catch(Exception ignored){}player=null;}
        if(focus!=null){getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);focus=null;}
    }
    @Override public void onDestroy(){
        release();stopForeground(STOP_FOREGROUND_REMOVE);
        if(failed)try{getSystemService(NotificationManager.class).notify(ID+1,notification("Audio gagal atau fokus audio tidak tersedia. Periksa file/volume.",false));}catch(RuntimeException ignored){}
        super.onDestroy();
    }
}
