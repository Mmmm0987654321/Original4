package com.hidedex.trading;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.os.Build;
import android.view.View;
import android.view.WindowInsets;
import android.graphics.Insets;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.graphics.Color;
import android.widget.FrameLayout;

/**
 * HideDex fullscreen Android shell.
 * The actual trading interface, wallet approval and signatures stay on the
 * official HTTPS website; no JavaScript bridge or native private key access.
 * All website URLs are drawn within this app without a browser URL toolbar.
 * Wallet deep links are delegated to the user's installed wallet app.
 */
public final class MainActivity extends Activity {
    private static final String HOME = "https://www.hidedex.com/";
    private FrameLayout surface;
    private WebView mainWebView;
    private WebView popupWebView;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Explicit edge-to-edge drawing plus real Android system-bar insets.
        // This is required on Android 15+ (targetSdk 35); otherwise the
        // system clock overlays HideDex's header and Android navigation
        // overlaps MARKET / TRADE / ACCOUNT at the bottom.
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        getWindow().setStatusBarColor(Color.rgb(8, 11, 16));
        getWindow().setNavigationBarColor(Color.BLACK);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= 29) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        WebView.setWebContentsDebuggingEnabled(false);

        surface = new FrameLayout(this);
        surface.setBackgroundColor(Color.rgb(8, 11, 16));
        surface.setOnApplyWindowInsetsListener((v, windowInsets) -> {
            int top, bottom, left, right;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = windowInsets.getInsets(
                        WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                Insets keyboard = windowInsets.getInsets(WindowInsets.Type.ime());
                left = bars.left;
                right = bars.right;
                top = bars.top;
                bottom = Math.max(bars.bottom, keyboard.bottom);
            } else {
                left = windowInsets.getSystemWindowInsetLeft();
                right = windowInsets.getSystemWindowInsetRight();
                top = windowInsets.getSystemWindowInsetTop();
                bottom = windowInsets.getSystemWindowInsetBottom();
            }
            if (v.getPaddingTop() != top || v.getPaddingBottom() != bottom
                    || v.getPaddingLeft() != left || v.getPaddingRight() != right) {
                v.setPadding(left, top, right, bottom);
            }
            // Keep insets available to the system rather than consuming them.
            return windowInsets;
        });
        mainWebView = createWebView();
        surface.addView(mainWebView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(surface);
        surface.requestApplyInsets();
        if (state == null) {
            mainWebView.loadUrl(HOME);
        } else {
            mainWebView.restoreState(state);
        }
    }

    private WebView createWebView() {
        WebView view = new WebView(this);
        view.setBackgroundColor(Color.rgb(8, 11, 16));
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadsImagesAutomatically(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setUseWideViewPort(true);
        // Meta-viewport is respected, and modest initial zoom-out fits compact
        // trading controls without changing the original website source.
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        view.setInitialScale(92);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSavePassword(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, true);

        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView target, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                return handleNavigation(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView target, String url) {
                return handleNavigation(Uri.parse(url));
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView parent, boolean isDialog,
                                          boolean isUserGesture, Message resultMsg) {
                if (popupWebView != null) {
                    closePopup();
                }
                popupWebView = createWebView();
                surface.addView(popupWebView, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT));
                WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                transport.setWebView(popupWebView);
                resultMsg.sendToTarget();
                return true;
            }

            @Override
            public void onCloseWindow(WebView window) {
                if (window == popupWebView) closePopup();
            }
        });
        view.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            if (url == null || !url.startsWith("https://")) return;
            launchExternal(Uri.parse(url));
        });
        return view;
    }

    private boolean handleNavigation(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) return true;
        if ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme)) {
            String host = uri.getHost();
            boolean trustedHost = host != null &&
                    ("www.hidedex.com".equalsIgnoreCase(host) ||
                     "hidedex.com".equalsIgnoreCase(host));
            if (trustedHost && "https".equalsIgnoreCase(scheme)) return false;
            // Third-party wallets, help links, and external OAuth pages are
            // never silently displayed as though they belonged to HideDex.
            launchExternal(uri);
            return true;
        }
        if ("intent".equalsIgnoreCase(scheme)) {
            try {
                Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                intent.addCategory(Intent.CATEGORY_BROWSABLE);
                intent.setComponent(null);
                intent.setSelector(null);
                startActivity(intent);
            } catch (Exception e) {
                // No matching installed wallet. Leave the app open.
            }
            return true;
        }
        if ("about".equalsIgnoreCase(scheme) || "blob".equalsIgnoreCase(scheme)
                || "data".equalsIgnoreCase(scheme)) return false;
        // wc:, metamask:, trust:, phantom:, and other wallet deep links.
        launchExternal(uri);
        return true;
    }

    private void launchExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(intent);
        } catch (ActivityNotFoundException ignored) {
            // The matching wallet app is not installed.
        }
    }

    private void closePopup() {
        if (popupWebView == null) return;
        WebView p = popupWebView;
        popupWebView = null;
        surface.removeView(p);
        p.stopLoading();
        p.destroy();
    }

    @Override
    public void onBackPressed() {
        if (popupWebView != null) {
            if (popupWebView.canGoBack()) popupWebView.goBack();
            else closePopup();
            return;
        }
        if (mainWebView != null && mainWebView.canGoBack()) {
            mainWebView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (mainWebView != null) mainWebView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (mainWebView != null) mainWebView.onResume();
    }

    @Override
    protected void onPause() {
        if (mainWebView != null) mainWebView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        closePopup();
        if (mainWebView != null) {
            surface.removeView(mainWebView);
            mainWebView.destroy();
            mainWebView = null;
        }
        super.onDestroy();
    }
}
