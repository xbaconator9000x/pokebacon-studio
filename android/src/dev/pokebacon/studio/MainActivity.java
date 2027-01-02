package dev.pokebacon.studio;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.content.res.Configuration;
import android.view.View;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ServiceWorkerClient;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String ORIGIN = "appassets.androidplatform.net";
    // The only outside address the app may read: the compiler and prebuilt starters for Build ROM here.
    private static final String TOOLS_HOST = "xbaconator9000x.github.io";
    private static final String TOOLS_PATH = "/pokebacon-studio/decomp-build/";
    private static final int PICK_FILE = 110, SAVE_FILE = 111;
    private WebView web;
    private StartupSound startupSound,groudonSound;
    private volatile StartupSound snorlaxSound;
    private final Object snorlaxAudioLock=new Object();
    private final java.util.concurrent.atomic.AtomicBoolean snorlaxPreparationQueued=new java.util.concurrent.atomic.AtomicBoolean();
    private volatile boolean startupDestroyed=false;
    private FrameLayout rootView;
    private final UpdateChecker updateChecker=new UpdateChecker(this);
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingBytes;
    private String pendingName;
    private String pendingRequestId;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final android.os.Handler ui = new android.os.Handler(android.os.Looper.getMainLooper());
    private boolean healthRunning=false,healthWaiting=false,recoveryShowing=false;
    private int backRequest=0;
    private String lastHealth="{}";
    private long lastHealthAt=0;
    private final Runnable healthTick=new Runnable(){@Override public void run(){
        if(!healthRunning||web==null)return;
        if(!healthWaiting){healthWaiting=true;web.evaluateJavascript("window.mapStudioHealth ? JSON.stringify(window.mapStudioHealth()) : null",value->{healthWaiting=false;try{Object decoded=new org.json.JSONTokener(value).nextValue();if(decoded instanceof String){lastHealth=(String)decoded;lastHealthAt=android.os.SystemClock.elapsedRealtime();}}catch(Exception ignored){}});}
        ui.postDelayed(this,3000);
    }};

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        startupSound=new StartupSound(this);
        groudonSound=new StartupSound(this,true);
        FrameLayout root = new FrameLayout(this);
        rootView = root;
        web = new WebView(this);
        applyAppearance(systemAppearance());
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return insets;
            });
        }
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        web.addJavascriptInterface(new Bridge(),"NativeBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serveAsset(request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                Uri uri=request.getUrl();
                if("https".equals(uri.getScheme())&&ORIGIN.equals(uri.getHost()))return false;
                if(request.hasGesture()&&("https".equals(uri.getScheme())||"http".equals(uri.getScheme()))) {
                    try {startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception ignored){}
                }
                return true;
            }
        });
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request){return serveAsset(request);}
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if(fileCallback!=null)fileCallback.onReceiveValue(null);
                fileCallback=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                String[] accepted=params.getAcceptTypes();
                boolean images=false;
                if(accepted!=null)for(String a:accepted)if(a!=null&&a.startsWith("image/"))images=true;
                if(images){intent.setType("image/*");intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/png","image/jpeg","image/webp","image/gif"});}
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try{startActivityForResult(intent,PICK_FILE);}catch(Exception error){fileCallback.onReceiveValue(null);fileCallback=null;notifyResult(false,"The file picker could not be opened.");}
                return true;
            }
        });
        web.loadUrl("https://"+ORIGIN+"/assets/index.html");
        if (!getPreferences(MODE_PRIVATE).getBoolean("migration-notice-seen",false)) {
            new AlertDialog.Builder(this)
                .setTitle("Welcome to PokéBacon Studio")
                .setMessage("Create maps, characters, events and music, then playtest and export your ROM.\n\nTo bring work across from an earlier editor, export your projects and My library there, then import them here. Keep your backups until you have checked the imported work.")
                .setPositiveButton("Start editing",(dialog,which)->getPreferences(MODE_PRIVATE).edit().putBoolean("migration-notice-seen",true).apply())
                .setCancelable(false)
                .show();
        }
    }

    private WebResourceResponse serveAsset(WebResourceRequest request){
                Uri uri=request.getUrl();
                if ("https".equals(uri.getScheme()) && TOOLS_HOST.equals(uri.getHost()) && "GET".equals(request.getMethod())
                        && uri.getPath()!=null && uri.getPath().startsWith(TOOLS_PATH) && !uri.getPath().contains("..")) return fetchTools(uri);
                if (!"https".equals(uri.getScheme()) || !ORIGIN.equals(uri.getHost())) {
                    if ("data".equals(uri.getScheme()) || "blob".equals(uri.getScheme())) return null;
                    return missing();
                }
                String path=uri.getPath();
                if(path==null || !path.startsWith("/assets/") || path.contains(".."))return missing();
                path=path.substring(8); if(path.isEmpty())path="index.html";
                try {
                    String mime=mime(path);
                    HashMap<String,String> headers=new HashMap<>();
                    headers.put("Cache-Control","no-cache");
                    headers.put("X-Content-Type-Options","nosniff");
                    return new WebResourceResponse(mime,mime.startsWith("text/")||mime.contains("json")||mime.contains("javascript")?"UTF-8":null,200,"OK",headers,getAssets().open(path));
                } catch(IOException error) { return missing(); }

    }

    private WebResourceResponse fetchTools(Uri uri){
        try {
            HttpURLConnection c=(HttpURLConnection)new URL(uri.toString()).openConnection();
            c.setConnectTimeout(20000);c.setReadTimeout(60000);c.setInstanceFollowRedirects(false);
            int code=c.getResponseCode();
            if(code!=200)return new WebResourceResponse("text/plain","UTF-8",code,"Error",new HashMap<>(),new ByteArrayInputStream(new byte[0]));
            String type=c.getContentType();
            String mime=type==null?mime(uri.getPath()):type.split(";")[0].trim();
            HashMap<String,String> headers=new HashMap<>();
            headers.put("Access-Control-Allow-Origin","*");
            headers.put("X-Content-Type-Options","nosniff");
            return new WebResourceResponse(mime,mime.startsWith("text/")||mime.contains("json")||mime.contains("javascript")?"UTF-8":null,200,"OK",headers,c.getInputStream());
        } catch(IOException error) { return missing(); }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",new HashMap<>(),new ByteArrayInputStream(new byte[0]));
    }
    private static String mime(String name) {
        name=name.toLowerCase(Locale.ROOT);
        if(name.endsWith(".html"))return "text/html";
        if(name.endsWith(".js")||name.endsWith(".mjs"))return "text/javascript";
        if(name.endsWith(".wasm"))return "application/wasm";
        if(name.endsWith(".css"))return "text/css";
        if(name.endsWith(".json")||name.endsWith(".webmanifest"))return "application/json";
        if(name.endsWith(".png"))return "image/png";
        if(name.endsWith(".svg"))return "image/svg+xml";
        if(name.endsWith(".jpg")||name.endsWith(".jpeg"))return "image/jpeg";
        if(name.endsWith(".webp"))return "image/webp";
        if(name.endsWith(".woff2"))return "font/woff2";
        return "text/plain";
    }
    private String safeName(String value) {
        String name=value.replaceAll("[^a-zA-Z0-9_. -]","_");
        if(name.length()>140)name=name.substring(0,140);
        if(name.isEmpty()||name.startsWith("."))name="map_export"+name;
        return name;
    }
    private void notifyResult(boolean ok,String message) { notifyResult(ok,message,null); }
    private void notifyResult(boolean ok,String message,String requestId) {
        runOnUiThread(()->{
            try{
                JSONObject info=new JSONObject();info.put("ok",ok);info.put("message",message);if(requestId!=null)info.put("requestId",requestId);
                web.evaluateJavascript("window.dispatchEvent(new CustomEvent('native-file-result',{detail:"+info.toString()+"}))",null);
            }catch(Exception ignored){}
            Toast.makeText(this,message,Toast.LENGTH_LONG).show();
        });
    }
    private String systemAppearance(){
        int night=getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return night==Configuration.UI_MODE_NIGHT_YES?"dark":"light";
    }
    private void applyAppearance(String theme){
        if(!"dark".equals(theme)&&!"light".equals(theme))return;
        boolean light="light".equals(theme);
        int colour=light?Color.rgb(244,245,247):Color.rgb(23,24,28);
        if(rootView!=null)rootView.setBackgroundColor(colour);
        if(web!=null)web.setBackgroundColor(colour);
        getWindow().setStatusBarColor(colour);
        getWindow().setNavigationBarColor(colour);
        View decor=getWindow().getDecorView();
        int mask=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        decor.setSystemUiVisibility(light?(decor.getSystemUiVisibility()|mask):(decor.getSystemUiVisibility()&~mask));
    }
    @Override public void onConfigurationChanged(Configuration config){
        super.onConfigurationChanged(config);
        if(web!=null)web.evaluateJavascript("window.PBAppAppearance && window.PBAppAppearance.refresh()",null);
    }
    // Do not allocate a third native audio track on every cold launch. Only the
    // selected Snorlax skin prewarms its fixed buffer, off the Android UI thread.
    private StartupSound ensureSnorlaxSound(){
        synchronized(snorlaxAudioLock){
            if(startupDestroyed)return null;
            if(snorlaxSound==null){
                StartupSound next=new StartupSound(this,"assets/startup-snorlax-yawn.pcm",46080,"PBStartupSnorlax");
                if(startupDestroyed){next.release();return null;}
                snorlaxSound=next;
                if(startupDestroyed){snorlaxSound=null;next.release();return null;}
            }
            return snorlaxSound;
        }
    }
    private void prepareSnorlaxSound(){
        if(startupDestroyed||snorlaxSound!=null||!snorlaxPreparationQueued.compareAndSet(false,true))return;
        try{io.execute(()->{try{ensureSnorlaxSound();}finally{snorlaxPreparationQueued.set(false);}});}
        catch(java.util.concurrent.RejectedExecutionException ignored){snorlaxPreparationQueued.set(false);}
    }
    public class Bridge {
        @JavascriptInterface public boolean playStartupIntroSound(){return startupSound!=null&&startupSound.play();}
        @JavascriptInterface public boolean playStartupGroudonSound(){return groudonSound!=null&&groudonSound.play();}
        @JavascriptInterface public void prepareStartupSnorlaxSound(){prepareSnorlaxSound();}
        @JavascriptInterface public boolean playStartupSnorlaxSound(){StartupSound sound=ensureSnorlaxSound();return sound!=null&&sound.play();}
        @JavascriptInterface public String getSystemTheme(){return systemAppearance();}
        @JavascriptInterface public void setAppTheme(String theme){
            if("light".equals(theme)||"dark".equals(theme))runOnUiThread(()->applyAppearance(theme));
        }
        @JavascriptInterface public void checkForUpdates(){updateChecker.check();}
        @JavascriptInterface public void checkForUpdatesSilently(){
            updateChecker.checkSilently(release->{
                if(web==null)return;
                JSONObject info=new JSONObject();
                try{
                    if(release!=null){info.put("version",release.version);info.put("page",release.page);}
                    web.evaluateJavascript("window.dispatchEvent(new CustomEvent('native-update-result',{detail:"+info.toString()+"}))",null);
                }catch(Exception ignored){}
            });
        }
        @JavascriptInterface public void saveFile(String name,String encoded,String type){export(name,encoded,type,false,null);}
        @JavascriptInterface public void saveFileTracked(String name,String encoded,String type,String requestId){if(requestId==null||!requestId.matches("[A-Za-z0-9_-]{1,128}")){notifyResult(false,"Invalid backup request.",requestId);return;}export(name,encoded,type,false,requestId);}
        @JavascriptInterface public void shareFile(String name,String encoded,String type){export(name,encoded,type,true,null);}
    }
    private void export(String requestedName,String encoded,String type,boolean share,String requestId){
        if(encoded.length()>140*1024*1024){notifyResult(false,"This export is too large. Export individual maps instead.",requestId);return;}
        final String name=safeName(requestedName);
        final String mimeType=type!=null&&type.matches("[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+")?type:"application/octet-stream";
        io.execute(()->{
            try{
                byte[] data=Base64.decode(encoded,Base64.DEFAULT);
                if(share){
                    File directory=new File(getCacheDir(),"exports");if(!directory.exists())directory.mkdirs();
                    File file=new File(directory,name);try(FileOutputStream stream=new FileOutputStream(file)){stream.write(data);}
                    Uri uri=Uri.parse("content://"+getPackageName()+".files/"+Uri.encode(name));
                    runOnUiThread(()->{
                        Intent intent=new Intent(Intent.ACTION_SEND);intent.setType(mimeType);intent.putExtra(Intent.EXTRA_STREAM,uri);intent.setClipData(ClipData.newRawUri(name,uri));intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        try{startActivity(Intent.createChooser(intent,"Share "+name));}catch(Exception error){notifyResult(false,"No app can share this file. Use Save file instead.",requestId);}
                    });
                }else if(Build.VERSION.SDK_INT>=29){
                    ContentValues values=new ContentValues();values.put(MediaStore.MediaColumns.DISPLAY_NAME,name);values.put(MediaStore.MediaColumns.MIME_TYPE,mimeType);values.put(MediaStore.MediaColumns.RELATIVE_PATH,Environment.DIRECTORY_DOWNLOADS+"/PokéBacon Studio");values.put(MediaStore.MediaColumns.IS_PENDING,1);
                    Uri uri=getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
                    if(uri==null)throw new IOException("Could not create download");
                    try{
                        try(OutputStream stream=getContentResolver().openOutputStream(uri)){if(stream==null)throw new IOException("Could not open download");stream.write(data);}
                        values.clear();values.put(MediaStore.MediaColumns.IS_PENDING,0);getContentResolver().update(uri,values,null,null);
                    }catch(Exception error){getContentResolver().delete(uri,null,null);throw error;}
                    notifyResult(true,"Saved to Downloads / PokéBacon Studio / "+name,requestId);
                }else{
                    runOnUiThread(()->{
                        if(pendingBytes!=null){notifyResult(false,"Finish the current save first.",requestId);return;}
                        pendingBytes=data;pendingName=name;pendingRequestId=requestId;
                        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType(mimeType);intent.putExtra(Intent.EXTRA_TITLE,name);
                        try{startActivityForResult(intent,SAVE_FILE);}catch(Exception error){pendingBytes=null;pendingName=null;pendingRequestId=null;notifyResult(false,"Could not open the save picker.",requestId);}
                    });
                }
            }catch(Exception error){notifyResult(false,"Could not export the file. Check available storage and try again.",requestId);}
        });
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PICK_FILE&&fileCallback!=null){
            Uri[] uris=null;
            if(result==RESULT_OK&&data!=null){ClipData clip=data.getClipData();if(clip!=null){uris=new Uri[clip.getItemCount()];for(int i=0;i<uris.length;i++)uris[i]=clip.getItemAt(i).getUri();}else if(data.getData()!=null)uris=new Uri[]{data.getData()};}
            fileCallback.onReceiveValue(uris);fileCallback=null;
        }
        if(request==SAVE_FILE){final byte[] bytes=pendingBytes;final String name=pendingName;final String requestId=pendingRequestId;pendingBytes=null;pendingName=null;pendingRequestId=null;if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null){final Uri uri=data.getData();io.execute(()->{try(OutputStream stream=getContentResolver().openOutputStream(uri)){if(stream==null)throw new IOException();stream.write(bytes);notifyResult(true,"Saved "+name,requestId);}catch(Exception error){notifyResult(false,"Could not save the file.",requestId);}});}else if(requestId!=null){notifyResult(false,"Save cancelled.",requestId);}}
    }
    private void copyDiagnostics(){
        try{JSONObject report=new JSONObject();report.put("appVersion","4.5.0");report.put("android",Build.VERSION.RELEASE);report.put("model",Build.MANUFACTURER+" "+Build.MODEL);
            android.content.pm.PackageInfo provider=WebView.getCurrentWebViewPackage();report.put("webView",provider==null?"unknown":provider.packageName+" "+provider.versionName);
            report.put("lastResponseAgeMs",lastHealthAt==0?-1:android.os.SystemClock.elapsedRealtime()-lastHealthAt);
            report.put("lastEditorState",new org.json.JSONTokener(lastHealth).nextValue());
            android.content.ClipboardManager clipboard=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);clipboard.setPrimaryClip(ClipData.newPlainText("PokéBacon Studio diagnostics",report.toString(2)));Toast.makeText(this,"Diagnostics copied. Paste them into your bug report.",Toast.LENGTH_LONG).show();
        }catch(Exception error){Toast.makeText(this,"Could not copy diagnostics.",Toast.LENGTH_LONG).show();}
    }
    private void editorRecovery(boolean stalled){
        if(recoveryShowing||isFinishing())return;recoveryShowing=true;
        new AlertDialog.Builder(this).setTitle(stalled?"Editor is not responding":"Editor controls")
            .setItems(new String[]{"Restore controls (keep work open)","Copy diagnostics","Reload last saved project","Close app"},(dialog,which)->{
                if(which==0)web.evaluateJavascript("window.mapStudioRecover && window.mapStudioRecover()",null);
                else if(which==1)copyDiagnostics();
                else if(which==2)new AlertDialog.Builder(this).setTitle("Reload editor?").setMessage("The last saved project will reopen. Unsaved edits may be lost.").setPositiveButton("Reload",(d,w)->{healthWaiting=false;web.reload();}).setNegativeButton("Cancel",null).show();
                else finish();
            }).setNegativeButton("Cancel",null).setOnDismissListener(d->recoveryShowing=false).show();
    }
    @Override public void onBackPressed(){
        final int ticket=++backRequest;final Runnable watchdog=()->{if(ticket==backRequest){backRequest++;editorRecovery(true);}};ui.postDelayed(watchdog,2500);
        web.evaluateJavascript("Boolean(window.mapStudioBack && window.mapStudioBack())",handled->{if(ticket!=backRequest)return;backRequest++;ui.removeCallbacks(watchdog);if(!"true".equals(handled))editorRecovery(false);});
    }
    @Override protected void onPause(){if(startupSound!=null)startupSound.stop();if(groudonSound!=null)groudonSound.stop();StartupSound snorlax=snorlaxSound;if(snorlax!=null)snorlax.stop();healthRunning=false;ui.removeCallbacks(healthTick);if(web!=null){web.evaluateJavascript("window.mapStudioSuspend && window.mapStudioSuspend()",null);web.onPause();}super.onPause();}
    @Override protected void onResume(){super.onResume();healthRunning=true;ui.removeCallbacks(healthTick);ui.post(healthTick);if(web!=null){web.onResume();web.evaluateJavascript("window.mapStudioResume && window.mapStudioResume()",null);}}
    @Override public void onTrimMemory(int level){super.onTrimMemory(level);if(level>=TRIM_MEMORY_RUNNING_LOW&&web!=null)web.post(()->web.evaluateJavascript("window.mapStudioTrimMemory && window.mapStudioTrimMemory()",null));}
    @Override protected void onDestroy(){startupDestroyed=true;if(startupSound!=null)startupSound.release();if(groudonSound!=null)groudonSound.release();StartupSound snorlax=snorlaxSound;if(snorlax!=null)snorlax.release();snorlaxSound=null;updateChecker.cancel();healthRunning=false;ui.removeCallbacksAndMessages(null);if(fileCallback!=null)fileCallback.onReceiveValue(null);io.shutdown();web.removeJavascriptInterface("NativeBridge");web.destroy();super.onDestroy();}
}
