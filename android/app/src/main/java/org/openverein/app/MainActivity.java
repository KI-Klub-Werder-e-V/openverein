package org.openverein.app;

import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;

/**
 * An app built for one club (OPENVEREIN_URL) opens that club's server. Without it, the app asks for the club
 * (mobile/index.html), remembers the address and from then on treats that server as its own.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        CapConfig built = CapConfig.loadDefault(this);
        if (built.getServerUrl() == null) {
            registerPlugin(ClubPlugin.class);
            SharedPreferences saved = ClubPlugin.saved(this);
            if (saved.contains("url")) {
                config = new CapConfig.Builder(this)
                    .setServerUrl(saved.getString("url", null))
                    .setStartPath(saved.getString("start", null))
                    .setErrorPath(built.getErrorPath())
                    .setAppendedUserAgentString(built.getAppendedUserAgentString())
                    .create();
            }
        }
        super.onCreate(savedInstanceState);
    }
}
