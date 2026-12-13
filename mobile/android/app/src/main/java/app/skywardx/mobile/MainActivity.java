package app.skywardx.mobile;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SkywardAuthPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
