package dev.pokebacon.studio;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.ProgressDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/** Official stable release checks; startup only returns metadata, installation requires confirmation. */
final class UpdateChecker {
    static final String PACKAGE="dev.shattered.mapstudio.next";
    static final String CERT="1181de51b390457daaf04ea9c63108dc084da9597bef23bf2bc19090e1ae7add";
    static final String ROOT="https://github.com/xbaconator9000x/pokebacon-studio/releases";
    static final String API_ROOT="https://api.github.com/repos/xbaconator9000x/pokebacon-studio/releases";
    static final String API=API_ROOT+"/latest";
    static final long MAX_APK=1024L*1024*1024;
    private final Activity activity;
    private boolean busy;
    private AtomicBoolean cancellation;
    private final AtomicBoolean startupStarted=new AtomicBoolean(),startupCancelled=new AtomicBoolean();
    UpdateChecker(Activity activity){this.activity=activity;}
    static int[] version(String s) {
        if(s==null||!s.matches("v?(0|[1-9][0-9]{0,8})\\.(0|[1-9][0-9]{0,8})\\.(0|[1-9][0-9]{0,8})"))throw new IllegalArgumentException("Unrecognised version");
        String[] p=s.replaceFirst("^v","").split("\\.");return new int[]{Integer.parseInt(p[0]),Integer.parseInt(p[1]),Integer.parseInt(p[2])};
    }
    static int compare(String a,String b){int[] x=version(a),y=version(b);for(int i=0;i<3;i++)if(x[i]!=y[i])return Integer.compare(x[i],y[i]);return 0;}
    static String normalized(String tag){int[] p=version(tag);return p[0]+"."+p[1]+"."+p[2];}
    static final class Release {
        String version,page,url,notes,digest,publishedDate; long size;
    }
    static String releaseDate(String value){
        if(value==null||!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z"))return null;
        try{return java.time.Instant.parse(value).toString().equals(value)?value.substring(0,10):null;}catch(Exception e){return null;}
    }
    static String dateLabel(String date){return date==null?"unavailable":date;}
    static Release readRelease(JSONObject j)throws Exception{
        if(!Boolean.FALSE.equals(j.opt("draft"))||!Boolean.FALSE.equals(j.opt("prerelease")))throw new IOException("Not a stable release");
        String tag=j.getString("tag_name");Release r=new Release();r.version=normalized(tag);
        r.page=ROOT+"/tag/"+tag;r.publishedDate=releaseDate(j.optString("published_at",null));
        if(!r.page.equals(j.optString("html_url")))throw new IOException("Unexpected release page");
        r.notes=j.optString("body","");if(r.notes.length()>24000)r.notes=r.notes.substring(0,24000);
        String name="PokeBacon_Studio_v"+r.version+".apk",url=ROOT+"/download/"+tag+"/"+name;
        JSONArray assets=j.optJSONArray("assets");int count=0;JSONObject a=null;
        if(assets!=null)for(int i=0;i<assets.length();i++){JSONObject candidate=assets.optJSONObject(i);if(candidate!=null&&name.equals(candidate.optString("name"))){count++;a=candidate;}}
        if(count==1&&url.equals(a.optString("browser_download_url"))&&"uploaded".equals(a.optString("state"))){
            long n=a.optLong("size",-1);if(n>0&&n<=MAX_APK){r.url=url;r.size=n;r.digest=a.optString("digest","");if(!r.digest.matches("sha256:[0-9a-fA-F]{64}"))r.digest="";}
        }
        return r;
    }
    private static HttpURLConnection request(String url)throws IOException{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent","PokeBacon-Studio-Updater");
        return c;
    }
    static boolean allowedRedirect(URL u){
        String h=u.getHost();
        return "https".equals(u.getProtocol())&&u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443)&&("release-assets.githubusercontent.com".equals(h)||"objects.githubusercontent.com".equals(h));
    }
    private static HttpURLConnection downloadConnection(String url)throws IOException{
        URL u=new URL(url);
        if(!url.startsWith(ROOT+"/download/"))throw new IOException("Unexpected download location");
        for(int i=0;i<4;i++){
            HttpURLConnection c=request(u.toString());int code=c.getResponseCode();
            if(code==200)return c;
            String location=c.getHeaderField("Location");c.disconnect();
            if(code<300||code>399||location==null)throw new IOException("Download unavailable");
            URL next=new URL(u,location);if(!allowedRedirect(next))throw new IOException("Unexpected download redirect");u=next;
        }
        throw new IOException("Too many download redirects");
    }
    private static Release fetchRelease(String url,AtomicBoolean cancelled)throws Exception {
        HttpURLConnection c=request(url);
        try{
            c.setRequestProperty("Accept","application/vnd.github+json");
            if(c.getResponseCode()!=200)throw new IOException("GitHub unavailable");
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            try(InputStream in=c.getInputStream()){byte[] chunk=new byte[8192];int n;while((n=in.read(chunk))!=-1){if(cancelled.get()||bytes.size()+n>1024*1024)throw new IOException("Check cancelled or too large");bytes.write(chunk,0,n);}}
            return readRelease(new JSONObject(new String(bytes.toByteArray(),StandardCharsets.UTF_8)));
        }finally{c.disconnect();}
    }
    private PackageInfo installed()throws Exception{return activity.getPackageManager().getPackageInfo(PACKAGE,signatureFlags());}
    private static int signatureFlags(){return Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;}
    private static long code(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
    static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte v:b)s.append(String.format(Locale.ROOT,"%02x",v&255));return s.toString();}
    private static boolean originalSigner(PackageInfo p)throws Exception{
        Signature[] signatures;
        if(Build.VERSION.SDK_INT>=28){if(p.signingInfo==null||p.signingInfo.hasMultipleSigners())return false;signatures=p.signingInfo.getApkContentsSigners();}
        else signatures=p.signatures;
        return signatures!=null&&signatures.length==1&&CERT.equals(hex(MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray())));
    }
    private void verify(File apk,Release r)throws Exception{
        PackageInfo actual=activity.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(),signatureFlags()),current=installed();
        if(actual==null||!PACKAGE.equals(actual.packageName)||!originalSigner(actual)||!originalSigner(current)||!r.version.equals(actual.versionName)||compare(actual.versionName,current.versionName)<=0||code(actual)<=code(current))
            throw new IOException("The APK identity, signature or version does not match the official update. It was not opened.");
    }
    private void browser(String page){
        try{activity.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(page)));}catch(Exception e){Toast.makeText(activity,"No browser available. Visit the official GitHub releases page.",Toast.LENGTH_LONG).show();}
    }
    private boolean active(){return !activity.isFinishing()&&!activity.isDestroyed();}
    private void message(String title,String message,String page){
        if(!active())return;
        AlertDialog.Builder b=new AlertDialog.Builder(activity).setTitle(title).setMessage(message).setPositiveButton("OK",null);
        if(page!=null)b.setNeutralButton("Official releases",(d,w)->browser(page));b.show();
    }
    void cancel(){startupCancelled.set(true);if(cancellation!=null)cancellation.set(true);}
    void checkSilently(java.util.function.Consumer<Release> result){
        if(!startupStarted.compareAndSet(false,true))return;
        new Thread(()->{
            Release newer=null;
            try{
                String current=installed().versionName;
                Release latest=fetchRelease(API,startupCancelled);
                if(compare(latest.version,current)>0)newer=latest;
            }catch(Exception ignored){}
            final Release answer=newer;
            activity.runOnUiThread(()->{if(active()&&!startupCancelled.get())result.accept(answer);});
        },"StudioStartupUpdate").start();
    }
    void check(){
        activity.runOnUiThread(()->{
            if(!active()||busy)return;busy=true;
            AtomicBoolean cancelled=new AtomicBoolean();cancellation=cancelled;
            ProgressDialog progress=ProgressDialog.show(activity,"Check for updates","Checking official GitHub releases…",true,true,d->cancelled.set(true));
            new Thread(()->{
                Release release=null;String current=null,error=null,installedDate=null;
                try{
                    current=installed().versionName;release=fetchRelease(API,cancelled);
                    if(compare(release.version,current)==0)installedDate=release.publishedDate;
                    else if(!cancelled.get()){
                        try{Release prior=fetchRelease(API_ROOT+"/tags/v"+normalized(current),cancelled);if(compare(prior.version,current)==0)installedDate=prior.publishedDate;}catch(Exception ignored){}
                    }
                }catch(Exception e){error="Could not check official GitHub releases. Check your connection and try again.";}
                final Release result=release;final String installedVersion=current,problem=error,currentDate=installedDate;
                activity.runOnUiThread(()->{busy=false;progress.dismiss();if(cancelled.get()||!active())return;
                    if(problem!=null){message("Update check",(installedVersion==null?"":"Installed: "+installedVersion+"\nRelease date: unavailable\n\n")+problem,ROOT);return;}
                    if(compare(result.version,installedVersion)<=0){message("Up to date","You are running version "+installedVersion+".\nRelease date: "+dateLabel(currentDate),null);return;}
                    String details="Installed: "+installedVersion+"\nRelease date: "+dateLabel(currentDate)+"\n\nAvailable: "+result.version+"\nLatest release date: "+dateLabel(result.publishedDate)+(result.url!=null?"\nDownload: "+String.format(Locale.ROOT,"%.1f MiB",result.size/1048576.0):"\nNo matching APK is available.")+"\n\n"+result.notes+"\n\nYour projects stay installed. Android will ask you before installing.";
                    AlertDialog.Builder b=new AlertDialog.Builder(activity).setTitle("Update available").setMessage(details).setNegativeButton("Not now",null).setNeutralButton("Official release",(d,w)->browser(result.page));
                    if(result.url!=null)b.setPositiveButton("Download update",(d,w)->chooseDownload(result));
                    b.show();
                });
            },"pb-update-check").start();
        });
    }
    private void chooseDownload(Release r){
        if(!activity.getPackageManager().canRequestPackageInstalls()){
            new AlertDialog.Builder(activity).setTitle("Android installer permission").setMessage("Android has not allowed this app to request APK installs. You can allow it in Android settings and check again, or open the official GitHub release. No download has started.")
                .setNegativeButton("Cancel",null).setNeutralButton("Official release",(d,w)->browser(r.page))
                .setPositiveButton("Android settings",(d,w)->{try{activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+PACKAGE)));}catch(Exception e){browser(r.page);}}).show();return;
        }
        if(busy)return;busy=true;
        AtomicBoolean cancelled=new AtomicBoolean();cancellation=cancelled;
        ProgressDialog progress=ProgressDialog.show(activity,"Downloading update","Downloading and checking the official APK…",true,true,d->cancelled.set(true));
        new Thread(()->{
            File temp=null,ready=null;String error=null;HttpURLConnection c=null;
            try{
                File directory=new File(activity.getCacheDir(),"updates");if(!directory.isDirectory()&&!directory.mkdirs())throw new IOException("Update cache unavailable");
                temp=File.createTempFile("pb-update-",".part",directory);c=downloadConnection(r.url);
                MessageDigest digest=MessageDigest.getInstance("SHA-256");long total=0;
                try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(temp)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1){if(cancelled.get())throw new IOException("Cancelled");total+=n;if(total>r.size||total>MAX_APK)throw new IOException("APK exceeds expected size");out.write(b,0,n);digest.update(b,0,n);}}
                if(cancelled.get()||total!=r.size)throw new IOException("Incomplete download");
                if(!r.digest.isEmpty()&&!r.digest.equalsIgnoreCase("sha256:"+hex(digest.digest())))throw new IOException("APK digest mismatch");
                ready=new File(directory,temp.getName().replace(".part",".apk"));if(!temp.renameTo(ready))throw new IOException("Could not prepare APK");
                verify(ready,r);
            }catch(Exception e){error="Couldn't verify the update. No app was installed. "+e.getMessage();if(ready!=null)ready.delete();ready=null;}
            finally{if(temp!=null)temp.delete();if(c!=null)c.disconnect();}
            final File apk=ready;final String problem=error;
            activity.runOnUiThread(()->{busy=false;progress.dismiss();if(cancelled.get()||!active()){if(apk!=null)apk.delete();return;}
                if(problem!=null){message("Update not installed",problem,r.page);return;}
                try{
                    Uri uri=Uri.parse("content://"+PACKAGE+".files/update/"+Uri.encode(apk.getName()));
                    Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    activity.startActivity(intent); // The system installer asks the user for confirmation.
                }catch(Exception e){apk.delete();message("Installer unavailable","No installation started. Use the official release page instead.",r.page);}
            });
        },"pb-update-download").start();
    }
}
