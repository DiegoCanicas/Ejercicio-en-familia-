package com.diegocanicas.entreno;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public class MainActivity extends Activity {
    static final String HOST = "diegocanicas.github.io";
    static final String URL = "https://" + HOST + "/Ejercicio-en-familia-/";
    static volatile boolean visible = false;

    private WebView web;
    private String puente;
    private boolean puenteTemprano = false;
    private volatile boolean empezarEnPerfiles = false;
    private boolean visto = false;

    private void aparecer() {
        if (visto) return;
        visto = true;
        web.animate().alpha(1f).setDuration(300).start();
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFF6B1424));
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Rest.channels(this);
        puente = leerPuente();

        // Entrada suave: fondo granate con la mancuerna (el de la ventana) y la web aparece con un fundido
        // cuando ya tiene algo pintado, en vez de una pantalla negra.
        web = new WebView(this);
        web.setBackgroundColor(0xFF6B1424);
        web.setAlpha(0f);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.addJavascriptInterface(new Puente(), "EntrenoAndroid");

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, puente, Collections.singleton("https://" + HOST));
            puenteTemprano = true;
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap f) {
                if (!puenteTemprano) v.evaluateJavascript(puente, null);
            }

            @Override
            public void onPageCommitVisible(WebView v, String url) { aparecer(); }

            @Override
            public void onPageFinished(WebView v, String url) { aparecer(); }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { }
                return true; // los enlaces de fuera se abren en el navegador
            }
        });

        // Abierta de cero (p. ej. tras quitarla de recientes): la web empieza en perfiles.
        // Si Android la cerró por su cuenta, vuelve con estado guardado (b != null) y sigue donde estaba.
        empezarEnPerfiles = (b == null);
        if (b != null) web.restoreState(b);
        else web.loadUrl(URL);
    }

    private String leerPuente() {
        try (InputStream in = getAssets().open("puente.js")) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
    @Override protected void onResume() { super.onResume(); visible = true; web.onResume(); Rest.cancelFin(this); }
    @Override protected void onPause() { visible = false; web.onPause(); super.onPause(); }

    private long salirAt = 0;

    @Override
    public void onBackPressed() {
        // Atrás del móvil = flecha de la app. En perfiles, la app avisa y el segundo atrás sale.
        web.evaluateJavascript("window.__entrenoAtras?__entrenoAtras():'salir'", r -> {
            if (r != null && r.contains("ok")) return;
            long now = System.currentTimeMillis();
            if (now - salirAt < 2500) { salirAt = 0; moveTaskToBack(true); }
            else salirAt = now;
        });
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        String p = permiso();
        web.evaluateJavascript("window.__entrenoPermiso&&__entrenoPermiso('" + p + "')", null);
    }

    String permiso() {
        if (Build.VERSION.SDK_INT < 33) return Rest.enabled(this) ? "granted" : "denied";
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return "granted";
        return getSharedPreferences("e", MODE_PRIVATE).getBoolean("pedido", false)
                && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) ? "denied" : "default";
    }

    class Puente {
        /** true solo la primera vez tras abrir la app de cero */
        @JavascriptInterface public boolean inicioLimpio() { boolean r = empezarEnPerfiles; empezarEnPerfiles = false; return r; }

        @JavascriptInterface public String permission() { return permiso(); }

        @JavascriptInterface public void requestPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && !"granted".equals(permiso())) {
                    getSharedPreferences("e", MODE_PRIVATE).edit().putBoolean("pedido", true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
                } else onRequestPermissionsResult(1, new String[0], new int[0]);
            });
        }

        @JavascriptInterface public void rest(String json) {
            try {
                JSONObject m = new JSONObject(json);
                Rest.update(MainActivity.this, m.optBoolean("on"), m.optLong("end"), m.optLong("start"),
                        m.optInt("target"), m.optString("who", ""));
            } catch (Exception e) { }
        }

        @JavascriptInterface public void vibrate(String json) {
            try {
                JSONArray a = new JSONArray(json);
                Vibrator v = getSystemService(Vibrator.class);
                if (v == null) return;
                if (a.length() == 1) { if (a.getLong(0) > 0) v.vibrate(VibrationEffect.createOneShot(a.getLong(0), VibrationEffect.DEFAULT_AMPLITUDE)); else v.cancel(); return; }
                long[] t = new long[a.length() + 1];
                for (int i = 0; i < a.length(); i++) t[i + 1] = a.getLong(i);
                v.vibrate(VibrationEffect.createWaveform(t, -1));
            } catch (Exception e) { }
        }

        @JavascriptInterface public void save(String name, String mime, String b64) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                Uri u;
                if (Build.VERSION.SDK_INT >= 29) {
                    u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(data); }
                } else {
                    java.io.File d = android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS);
                    d.mkdirs();
                    try (OutputStream o = new java.io.FileOutputStream(new java.io.File(d, name))) { o.write(data); }
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Guardado en Descargas: " + name, Toast.LENGTH_LONG).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "No se pudo guardar el archivo", Toast.LENGTH_LONG).show());
            }
        }
    }
}
