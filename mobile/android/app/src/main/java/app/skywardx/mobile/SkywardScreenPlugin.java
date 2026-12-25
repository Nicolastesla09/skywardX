package app.skywardx.mobile;

import android.content.pm.ActivityInfo;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** SKY-171: the flight page is played sideways and without the system bars; every other page follows the phone. */
@CapacitorPlugin(name = "SkywardScreen")
public class SkywardScreenPlugin extends Plugin {
    @PluginMethod
    public void landscape(PluginCall call) {
        set(call, ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE, true);
    }

    @PluginMethod
    public void free(PluginCall call) {
        set(call, ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED, false);
    }

    private void set(PluginCall call, int orientation, boolean game) {
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(orientation);
            WindowInsetsControllerCompat bars =
                WindowCompat.getInsetsController(getActivity().getWindow(), getBridge().getWebView());
            bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (game) {
                bars.hide(WindowInsetsCompat.Type.systemBars());
                getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                bars.show(WindowInsetsCompat.Type.systemBars());
                getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            call.resolve();
        });
    }
}
