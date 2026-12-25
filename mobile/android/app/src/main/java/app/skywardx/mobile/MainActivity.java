package app.skywardx.mobile;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SkywardAuthPlugin.class);
        registerPlugin(SkywardScreenPlugin.class);
        registerPlugin(SkywardVoicePlugin.class);
        super.onCreate(savedInstanceState);
        // SKY-085: Back first closes what is open in the app (sheet, drawer, camera, other tab);
        // the app answers through window.SkyBack.back(). Only when nothing is left does Back leave.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge() != null ? getBridge().getWebView() : null;
                if (web == null) { leave(); return; }
                web.evaluateJavascript(
                    "(function(){try{return !!(window.SkyBack&&window.SkyBack.back());}catch(e){return false;}})()",
                    value -> { if (!"true".equals(value)) leave(); });
            }

            private void leave() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }
}
