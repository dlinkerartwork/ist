package com.dlinkerartwork.ist;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class GeoDatabase {
    private final Context c;
    private JSONObject catalog;
    private static final Pattern TOKEN=Pattern.compile("[\\p{L}\\p{N}]+");
    GeoDatabase(Context c){this.c=c.getApplicationContext();}
    synchronized JSONObject catalog()throws Exception{
        if(catalog!=null)return catalog;
        try(InputStream in=c.getAssets().open("assets/geography/catalog.json");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>1024*1024)throw new IOException("Catalog too large");}
            JSONObject m=new JSONObject(out.toString("UTF-8"));
            if(!"ist.geography.sqlite.v1".equals(m.getString("schema"))||!m.getString("snapshot").matches("[a-f0-9]{64}"))throw new IOException("Invalid catalog");
            catalog=m;return m;
        }catch(FileNotFoundException e){return null;}
    }
    private static String match(String q,String a){
        if(q==null||a==null||q.length()>100||a.length()>100)throw new IllegalArgumentException("Invalid search");
        StringBuilder out=new StringBuilder();boolean useful=false;
        for(int k=0;k<2;k++){
            String s=Normalizer.normalize(k==0?q:a,Normalizer.Form.NFKD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT);
            Matcher m=TOKEN.matcher(s);int n=0;
            while(m.find()&&n++<16){String word=m.group();if(k==0&&word.length()>=2)useful=true;if(out.length()>0)out.append(' ');if(k==1)out.append("admin:");out.append(word).append('*');}
        }
        return useful?out.toString():"";
    }
    private JSONObject entry(String country)throws Exception{
        if(country==null||!country.matches("[A-Z]{2}"))throw new IllegalArgumentException("Invalid country");
        JSONObject m=catalog();if(m==null)throw new IOException("Database belum tersedia.");
        JSONArray cs=m.getJSONArray("countries");for(int i=0;i<cs.length();i++){JSONObject x=cs.getJSONObject(i);if(country.equals(x.getString("country")))return x;}
        throw new IOException("Negara tidak tersedia.");
    }
    // Copy only the selected country into private cache, not the global database.
    private File local(String country,JSONObject entry)throws Exception{
        File dir=new File(c.getCacheDir(),"ist-geography-v1");if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Cache unavailable");
        String hash=entry.getString("sha256");if(!hash.matches("[a-f0-9]{64}"))throw new IOException("Invalid hash");
        long size=entry.getLong("bytes");File dest=new File(dir,country+"-"+hash+".db");
        if(dest.isFile()&&dest.length()==size)return dest;
        File temp=File.createTempFile("geo-", ".tmp",dir);
        try{
            MessageDigest digest=MessageDigest.getInstance("SHA-256");long total=0;
            try(InputStream in=c.getAssets().open("assets/geography/"+country+".db");OutputStream out=new FileOutputStream(temp)){
                byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1){total+=n;if(total>size)throw new IOException("Invalid asset size");out.write(b,0,n);digest.update(b,0,n);}
            }
            StringBuilder h=new StringBuilder();for(byte b:digest.digest())h.append(String.format(Locale.ROOT,"%02x",b&255));
            if(total!=size||!hash.equals(h.toString()))throw new IOException("Database checksum mismatch");
            if(dest.exists()&&!dest.delete())throw new IOException("Cannot replace cache");
            if(!temp.renameTo(dest))throw new IOException("Cannot install local database");
            File[] old=dir.listFiles();if(old!=null)for(File f:old)if(!f.equals(dest)&&f.getName().endsWith(".db"))f.delete();
            return dest;
        }finally{temp.delete();}
    }
    synchronized JSONObject search(String country,String q,String admin)throws Exception{
        String term=match(q,admin);JSONArray rows=new JSONArray();boolean more=false;
        if(!term.isEmpty()){
            File file=local(country,entry(country));
            try(SQLiteDatabase db=SQLiteDatabase.openDatabase(file.getAbsolutePath(),null,SQLiteDatabase.OPEN_READONLY|SQLiteDatabase.NO_LOCALIZED_COLLATORS);
                Cursor r=db.rawQuery("SELECT p.id,p.name,p.admin_json,p.lat,p.lon,p.feature,p.zone FROM names JOIN places p ON p.id=names.docid WHERE names MATCH ? ORDER BY CASE WHEN lower(p.name)=lower(?) THEN 0 ELSE 1 END,p.name COLLATE NOCASE,p.id LIMIT 31",new String[]{term,q.trim()})){
                while(r.moveToNext()){if(rows.length()==30){more=true;break;}rows.put(new JSONObject().put("id",r.getLong(0)).put("name",r.getString(1)).put("admin",new JSONArray(r.getString(2))).put("lat",r.getDouble(3)).put("lon",r.getDouble(4)).put("feature",r.getString(5)).put("zone",r.getString(6)));}
            }
        }
        return new JSONObject().put("rows",rows).put("truncated",more);
    }
}
