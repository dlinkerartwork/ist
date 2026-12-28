package com.dlinkerartwork.ist;

import android.content.*;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.provider.OpenableColumns;
import java.io.*;

/** Private, bounded offline copies. One independent slot per prayer. */
final class AzanFiles {
    static final long MAX_BYTES=20L*1024*1024, MAX_MS=10*60*1000L;
    static boolean valid(int slot){return slot>=0&&slot<5;}
    private static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("ist_azan_v1",Context.MODE_PRIVATE);}
    static File file(Context c,int slot){if(!valid(slot))throw new IllegalArgumentException("slot");return new File(c.getFilesDir(),"azan-"+slot+".audio");}
    static String defaultName(int slot){if(!valid(slot))throw new IllegalArgumentException("slot");return slot==0?"Adzan_Subuh.mp3":"Adzan.mp3";}
    static String defaultPath(int slot){return "assets/azan/"+defaultName(slot);}
    static AssetFileDescriptor openDefault(Context c,int slot)throws IOException{return c.getAssets().openFd(defaultPath(slot));}
    static boolean hasDefault(Context c,int slot){if(!valid(slot))return false;try(AssetFileDescriptor fd=openDefault(c,slot)){return fd.getLength()>0&&fd.getLength()<=MAX_BYTES;}catch(IOException e){return false;}}
    static String source(Context c,int slot){return !valid(slot)?"none":file(c,slot).isFile()?"custom":hasDefault(c,slot)?"default":"none";}
    static boolean hasAudio(Context c,int slot){return !"none".equals(source(c,slot));}
    static boolean available(Context c,int slot){return hasAudio(c,slot)&&volume(c,slot)>0;}
    static void setSource(Context c,int slot,MediaPlayer p)throws IOException{
        if(file(c,slot).isFile()){p.setDataSource(file(c,slot).getAbsolutePath());return;}
        try(AssetFileDescriptor fd=openDefault(c,slot)){p.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());}
    }
    static int volume(Context c,int slot){return Math.max(0,Math.min(100,prefs(c).getInt("volume"+slot,70)));}
    static void volume(Context c,int slot,int value){if(valid(slot)&&value>=0&&value<=100)prefs(c).edit().putInt("volume"+slot,value).apply();}
    static String name(Context c,int slot){String source=source(c,slot);return "custom".equals(source)?prefs(c).getString("name"+slot,"Audio lokal"):"default".equals(source)?defaultName(slot):"";}
    static synchronized void remove(Context c,int slot){if(valid(slot)){file(c,slot).delete();prefs(c).edit().remove("name"+slot).apply();}}
    static synchronized void copy(Context c,int slot,Uri uri)throws Exception{
        if(!valid(slot)||uri==null||!"content".equals(uri.getScheme()))throw new IOException("Pilih file audio yang valid.");
        File target=file(c,slot),tmp=File.createTempFile("azan-", ".tmp",c.getFilesDir());
        try{
            String label="Audio lokal";
            try(Cursor cur=c.getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
                if(cur!=null&&cur.moveToFirst()&&cur.getString(0)!=null)label=cur.getString(0);
            }catch(Exception ignored){}
            label=label.replaceAll("[\\p{Cntrl}]","").trim();if(label.isEmpty())label="Audio lokal";if(label.length()>120)label=label.substring(0,120);
            try(InputStream in=c.getContentResolver().openInputStream(uri);FileOutputStream out=new FileOutputStream(tmp)){
                if(in==null)throw new IOException("File tidak dapat dibuka.");
                byte[] buf=new byte[16384];long total=0;int n;
                while((n=in.read(buf))!=-1){total+=n;if(total>MAX_BYTES)throw new IOException("Maksimum ukuran audio 20 MiB.");out.write(buf,0,n);}
                if(total==0)throw new IOException("File kosong.");out.getFD().sync();
            }
            MediaMetadataRetriever m=new MediaMetadataRetriever();
            try{
                m.setDataSource(tmp.getAbsolutePath());
                String duration=m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                String audio=m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO);
                String video=m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO);
                long ms=duration==null?0:Long.parseLong(duration);
                if(!"yes".equals(audio)||"yes".equals(video)||ms<=0||ms>MAX_MS)throw new IOException("Gunakan audio tanpa video, maksimum 10 menit.");
            }finally{m.release();}
            // Android private files reside on the same filesystem; rename replaces atomically.
            if(!tmp.renameTo(target))throw new IOException("Gagal menyimpan audio.");
            prefs(c).edit().putString("name"+slot,label).apply();
        }finally{tmp.delete();}
    }
}
