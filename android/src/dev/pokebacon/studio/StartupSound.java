package dev.pokebacon.studio;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;

/** One fixed, original launcher effect. No URLs, arbitrary samples or audio autoplay. */
final class StartupSound {
    private static final String TAG="PBStartupSound";
    private static final int RATE=48000, FRAMES=18240;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private AudioTrack track;
    private int generation=0;

    StartupSound(Context context) {
        try (InputStream stream=context.getAssets().open("assets/startup-release.pcm");
             ByteArrayOutputStream out=new ByteArrayOutputStream(FRAMES*2)) {
            byte[] chunk=new byte[4096]; int n;
            while((n=stream.read(chunk))!=-1) {
                if(out.size()+n>FRAMES*2) throw new IllegalStateException("Unexpected startup audio size");
                out.write(chunk,0,n);
            }
            byte[] pcm=out.toByteArray();
            if(pcm.length!=FRAMES*2)throw new IllegalStateException("Incomplete startup audio");
            track=new AudioTrack.Builder()
                .setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                .setAudioFormat(new AudioFormat.Builder().setSampleRate(RATE)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(pcm.length).build();
            if(track.getState()!=AudioTrack.STATE_NO_STATIC_DATA
                &&track.getState()!=AudioTrack.STATE_INITIALIZED) throw new IllegalStateException("AudioTrack unavailable");
            if(track.write(pcm,0,pcm.length,AudioTrack.WRITE_BLOCKING)!=pcm.length
                ||track.getState()!=AudioTrack.STATE_INITIALIZED)throw new IllegalStateException("AudioTrack did not load PCM");
            Log.i(TAG,"ready pcmFrames="+FRAMES+" rate="+RATE);
        } catch(Exception error) {
            release();
            Log.w(TAG,"Native startup audio unavailable; Web Audio may be used",error);
        }
    }
    /** Invoked only by the bundled trusted-latch gesture, never on page load. */
    synchronized boolean play() {
        if(track==null)return false;
        try {
            if(track.getPlayState()!=AudioTrack.PLAYSTATE_STOPPED)track.stop();
            if(track.reloadStaticData()!=AudioTrack.SUCCESS)throw new IllegalStateException("Could not reset startup audio");
            track.play();
            final int ticket=++generation;
            Log.i(TAG,"gesture playback started");
            // Actual native playback-head receipt, not merely a JS promise.
            ui.postDelayed(()->{
                synchronized(StartupSound.this) {
                    if(track!=null&&generation==ticket)
                        Log.i(TAG,"playbackHeadFrames="+track.getPlaybackHeadPosition()+" expected="+FRAMES);
                }
            },650);
            return true;
        } catch(Exception error) {
            Log.w(TAG,"Native startup playback failed; using Web Audio",error);
            return false;
        }
    }
    synchronized void stop() {
        generation++;
        if(track!=null)try{if(track.getPlayState()!=AudioTrack.PLAYSTATE_STOPPED)track.stop();}catch(Exception ignored){}
    }
    synchronized void release() {
        stop();ui.removeCallbacksAndMessages(null);
        if(track!=null){track.release();track=null;}
    }
}
