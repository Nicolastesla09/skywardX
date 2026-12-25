package app.skywardx.mobile;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** SKY-175: Android's WebView has no speechSynthesis, so the ship's AI speaks through the phone's own voice. */
@CapacitorPlugin(name = "SkywardVoice")
public class SkywardVoicePlugin extends Plugin {
    private final Map<String, PluginCall> open = new ConcurrentHashMap<>();
    private TextToSpeech tts;
    private boolean ready;
    private int count;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> ready = status == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { finish(id, true); }
            @Override public void onError(String id) { finish(id, false); }
            @Override public void onStop(String id, boolean interrupted) { finish(id, true); }
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        Locale locale = Locale.forLanguageTag(call.getString("lang", "vi-VN"));
        if (!ready || text.isEmpty() || tts.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) {
            call.reject("no_voice");
            return;
        }
        String id = "sky" + (++count);
        open.put(id, call);
        tts.setSpeechRate(call.getFloat("rate", 1f));
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), id) != TextToSpeech.SUCCESS) finish(id, false);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (ready) tts.stop();
        call.resolve();
    }

    private void finish(String id, boolean ok) {
        PluginCall call = id == null ? null : open.remove(id);
        if (call == null) return;
        if (ok) call.resolve(); else call.reject("speech_failed");
    }

    @Override
    protected void handleOnPause() {
        if (ready) tts.stop();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
    }
}
