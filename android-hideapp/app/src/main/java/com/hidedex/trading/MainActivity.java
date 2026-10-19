package com.hidedex.trading;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.browser.customtabs.CustomTabsIntent;

/**
 * Thin Android shell for the existing HideDex website.
 * Uses the system browser's Custom Tabs rather than an embedded WebView,
 * preserving a real secure browser origin for wallet and signing flows.
 * No website signing or trading code is bundled or modified.
 */
public final class MainActivity extends Activity {
    private static final Uri WEBSITE = Uri.parse("https://www.hidedex.com/");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            CustomTabsIntent tabs = new CustomTabsIntent.Builder()
                .setShowTitle(false)
                .setColorScheme(CustomTabsIntent.COLOR_SCHEME_DARK)
                .setShareState(CustomTabsIntent.SHARE_STATE_OFF)
                .build();
            tabs.launchUrl(this, WEBSITE);
        } catch (Exception error) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, WEBSITE));
            } catch (ActivityNotFoundException ignored) {
                // No browser installed; launching HTTPS content is not possible.
            }
        }
        finish();
    }
}
