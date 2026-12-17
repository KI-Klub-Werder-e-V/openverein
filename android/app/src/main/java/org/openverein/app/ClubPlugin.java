package org.openverein.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Follows the openverein:// links of the app's own pages and of the sign-in pages (AuthLayout.tsx). */
@CapacitorPlugin(name = "Club")
public class ClubPlugin extends Plugin {

    static SharedPreferences saved(Context context) {
        return context.getSharedPreferences("club", Context.MODE_PRIVATE);
    }

    @Override
    public Boolean shouldOverrideLoad(Uri link) {
        if (!"openverein".equals(link.getScheme())) return null;
        SharedPreferences.Editor club = saved(getContext()).edit();
        if ("wechseln".equals(link.getHost())) {
            club.clear();
        } else if ("verein".equals(link.getHost())) {
            // Only the app's own page names a server: a page on the web must not move the app to another one.
            String page = bridge.getWebView().getUrl();
            String url = link.getQueryParameter("url");
            if (page == null || !bridge.getHost().equals(Uri.parse(page).getHost()) || url == null || !url.startsWith("https://")) return true;
            club.putString("url", url).putString("start", link.getQueryParameter("start"));
        } else if (!"neu-laden".equals(link.getHost())) {
            return true;
        }
        club.commit();
        getActivity().recreate();
        return true;
    }
}
