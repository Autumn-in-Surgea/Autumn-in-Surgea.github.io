package io.github.autumninsurgea.game;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.*;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class GameActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/";
    private static final int IMPORT = 1, EXPORT = 2;
    private final ExecutorService disk = Executors.newSingleThreadExecutor();
    private WebView board;
    private FrameLayout frame;
    private String theme = "light";
    private Records records;
    private int pending;
    private String exportBody;
    private boolean full;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        board = new WebView(this);
        frame = new FrameLayout(this);
        frame.addView(board);
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            // The inset frame already provides a solid backdrop for both icon sets.
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setNavigationBarColor(0x00000000);
            getWindow().setStatusBarColor(0x00000000);
            frame.setOnApplyWindowInsetsListener((v, w) -> {
                Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        theme = getPreferences(MODE_PRIVATE).getString("theme", "light");
        applyTheme();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::onBackPressed);
        WebSettings settings = board.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        board.setOverScrollMode(View.OVER_SCROLL_NEVER);
        board.setHapticFeedbackEnabled(true);
        board.setWebViewClient(new LocalFiles());
        board.setWebChromeClient(new WebChromeClient());
        board.addJavascriptInterface(new Bridge(), "SurgeaHost");
        board.loadUrl(HOME);
    }

    private boolean nightMode() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    private void applyTheme() {
        boolean dark = theme.equals("dark") || (theme.equals("system") && nightMode());
        int color = dark ? 0xff101d22 : 0xfff8f7f0;
        board.setBackgroundColor(color);
        frame.setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= 30) {
            int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            getWindow().getInsetsController().setSystemBarsAppearance(dark ? 0 : mask, mask);
        } else {
            getWindow().setStatusBarColor(color);
            getWindow().setNavigationBarColor(color);
            int mask = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int flags = board.getSystemUiVisibility();
            board.setSystemUiVisibility(dark ? flags & ~mask : flags | mask);
        }
    }

    @Override public void onConfigurationChanged(Configuration next) {
        super.onConfigurationChanged(next);
        if (!theme.equals("system")) return;
        applyTheme();
        board.evaluateJavascript("window.dispatchEvent(new Event('surgea-theme'))", null);
    }

    // The manifest grants no network or storage permissions. Only packaged
    // assets can be loaded. Forbid child frames and all top-level navigation.
    private final class LocalFiles extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri uri = r.getUrl();
            String name = uri.getPath();
            try {
                if (uri.toString().startsWith(HOME) && "GET".equals(r.getMethod()) &&
                    name != null && !name.contains("..") && !name.contains("\\") && !name.startsWith("//")) {
                    name = name.equals("/") ? "index.html" : name.substring(1);
                    String ext = name.substring(name.lastIndexOf('.') + 1);
                    String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    if (ext.equals("js")) type = "text/javascript";
                    if (ext.equals("woff2")) type = "font/woff2";
                    if (ext.equals("webmanifest")) type = "application/manifest+json";
                    if (type == null) type = "application/octet-stream";
                    String csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
                        "img-src 'self' data: blob:; object-src 'none'; worker-src 'self' blob:; " +
                        "frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
                    return new WebResourceResponse(type, null, 200, "OK",
                        Collections.singletonMap("Content-Security-Policy", csp), getAssets().open(name));
                }
            } catch (Exception ignored) { }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), null);
        }
    }

    private void reply(int token, boolean ok, Object data) {
        String json = data instanceof String ? JSONObject.quote((String)data) : String.valueOf(data);
        String js = "window.surgeaReply(" + token + "," + ok + "," + json + ")";
        runOnUiThread(() -> { if (!isDestroyed()) board.evaluateJavascript(js, null); });
    }

    private void toggle() {
        full = !full;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (full) c.hide(WindowInsets.Type.systemBars());
            else c.show(WindowInsets.Type.systemBars());
        } else {
            board.setSystemUiVisibility(full ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION : View.SYSTEM_UI_FLAG_VISIBLE);
            applyTheme();
        }
    }

    private final class Bridge {
        @JavascriptInterface public boolean systemDark() { return nightMode(); }
        @JavascriptInterface public void setTheme(String mode) {
            if (!"light".equals(mode) && !"dark".equals(mode) && !"system".equals(mode)) return;
            runOnUiThread(() -> {
                if (theme.equals(mode)) return;
                theme = mode;
                // Cache the frame color for the interval before the WebView paints.
                getPreferences(MODE_PRIVATE).edit().putString("theme", mode).apply();
                applyTheme();
            });
        }
        @JavascriptInterface public void post(int token, String op, String json, String body) {
            disk.execute(() -> {
                try {
                    if (json.length() > Records.LIMIT || body.length() > Records.LIMIT) throw new IllegalArgumentException();
                    JSONObject args = new JSONObject(json);
                    if (op.equals("choose") || op.equals("export")) {
                        runOnUiThread(() -> {
                            if (pending != 0) { reply(token, false, null); return; }
                            pending = token;
                            exportBody = op.equals("export") ? body : null;
                            try { openPicker(exportBody == null ? IMPORT : EXPORT, args.optString("name", "surgea")); }
                            catch (Exception error) { pending = 0; exportBody = null; reply(token, false, null); }
                        });
                    } else if (op.equals("fullscreen")) {
                        runOnUiThread(() -> { toggle(); reply(token, true, null); });
                    } else {
                        if (records == null) records = new Records(getApplicationContext());
                        reply(token, true, records.request(op, args, body));
                    }
                } catch (Exception error) { reply(token, false, null); }
            });
        }
        @JavascriptInterface public void haptic(String kind) {
            int effect = kind.equals("impact") ? HapticFeedbackConstants.LONG_PRESS :
                kind.equals("success") && Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM :
                HapticFeedbackConstants.CLOCK_TICK;
            runOnUiThread(() -> board.performHapticFeedback(effect));
        }
        @JavascriptInterface public void background() { runOnUiThread(() -> moveTaskToBack(true)); }
    }

    private void openPicker(int request, String name) {
        Intent i = new Intent(request == EXPORT ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/json");
        if (request == EXPORT) i.putExtra(Intent.EXTRA_TITLE, name.replaceAll("[^A-Za-z0-9_-]", "") + ".json");
        startActivityForResult(i, request);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request != IMPORT && request != EXPORT) return;
        final int token = pending;
        final String contents = exportBody;
        final Uri doc = uri;
        exportBody = null;
        pending = 0;
        if (token == 0) return;
        if (doc == null) { reply(token, true, null); return; }
        disk.execute(() -> {
            try {
                if (request == EXPORT) {
                    try (OutputStream stream = getContentResolver().openOutputStream(doc, "wt")) {
                        stream.write(contents.getBytes(StandardCharsets.UTF_8));
                    }
                    reply(token, true, true);
                } else {
                    try (InputStream stream = getContentResolver().openInputStream(doc)) {
                        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                        byte[] buffer = new byte[16384];
                        for (int n; (n = stream.read(buffer)) != -1;) {
                            if (bytes.size() + n > Records.LIMIT) throw new IllegalArgumentException();
                            bytes.write(buffer, 0, n);
                        }
                        reply(token, true, bytes.toString("UTF-8"));
                    }
                }
            } catch (Exception error) { reply(token, false, null); }
        });
    }

    @Override public void onBackPressed() { board.evaluateJavascript("window.surgeaBack?.()", null); }
    @Override protected void onPause() { board.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); board.onResume(); }
    @Override protected void onDestroy() {
        board.removeJavascriptInterface("SurgeaHost");
        board.destroy();
        disk.execute(() -> { if (records != null) records.close(); });
        disk.shutdown();
        super.onDestroy();
    }
}
