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
import android.view.View;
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
import org.unifiedpush.android.connector.UnifiedPush;

import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.function.Consumer;

public class MainActivity extends Activity {
    static final String HOST = "diegocanicas.github.io";
    static final String URL = "https://" + HOST + "/Ejercicio-en-familia-/";
    static final String PRUEBA = "com.diegocanicas.entreno.PRUEBA";
    static volatile boolean visible = false;

    private WebView web;
    private String puente;
    private boolean puenteTemprano = false;
    private volatile boolean empezarEnPerfiles = false;
    private boolean listo = false, visto = false;
    private View arranque; // pantalla de arranque de Android 12+, que se deja puesta encima hasta que la web esté lista

    /** La web ya tiene su primera pantalla: esperar a que esté dibujada y descubrirla. */
    private void listo() {
        if (listo) return;
        listo = true;
        web.postVisualStateCallback(1, new WebView.VisualStateCallback() {
            @Override public void onComplete(long id) { aparecer(); }
        });
        web.postDelayed(this::aparecer, 500); // por si ese aviso no llega
    }

    /** Un solo fundido: el círculo del arranque no se quita hasta que la web, con el mismo círculo en el mismo sitio, lo ha tapado. */
    private void aparecer() {
        if (visto) return;
        visto = true;
        if (arranque != null) {
            web.setAlpha(1f);
            limpiarFondo();
            quitarArranque();
        } else web.animate().alpha(1f).setDuration(150).withEndAction(() -> { limpiarFondo(); montar(); }).start();
    }

    /** Ya no hay nada encima: la web empieza a montar la mancuerna píxel a píxel. */
    private void montar() { web.evaluateJavascript("window.__introYa&&__introYa()", null); }

    private void limpiarFondo() {
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFF6B1424));
    }

    private void quitarArranque() {
        View v = arranque;
        arranque = null;
        v.animate().alpha(0f).setDuration(150).withEndAction(() -> { Arranque.quitar(v); montar(); }).start();
    }

    /** Aparte para que Android anterior a 12 no cargue estas clases. */
    @android.annotation.TargetApi(31)
    private static class Arranque {
        static void retener(MainActivity a) {
            a.getSplashScreen().setOnExitAnimationListener(v -> {
                a.arranque = v;
                if (a.visto) a.quitarArranque();
            });
        }
        static void quitar(View v) { ((android.window.SplashScreenView) v).remove(); }
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Rest.channels(this);
        AvisosReceiver.canal(this);
        AvisosReceiver.alListo = avisosListos;
        puente = leerPuente();

        // Entrada sin parpadeo: el círculo del arranque se queda fijo hasta que la web avisa (puente.js)
        // de que ya tiene el suyo pintado; si tarda (sin cobertura), a los 3 s se descubre igual.
        if (Build.VERSION.SDK_INT >= 31) Arranque.retener(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFF6B1424);
        web.setAlpha(0.01f); // con 0 Android no la dibuja y no estaría preparada al descubrirla
        web.postDelayed(this::listo, 3000);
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
        else web.loadUrl(direccion(getIntent()));
    }

    /** Copia de prueba de la web: al entrar por el atajo «Versión de prueba», o si se dejó contando kilómetros en ella */
    private String direccion(Intent i) {
        boolean contando = GpsService.activo && getSharedPreferences("e", MODE_PRIVATE).getBoolean("gpsPrueba", false);
        return contando || i != null && PRUEBA.equals(i.getAction()) ? URL + "prueba/" : URL;
    }

    private boolean enPrueba() { String u = web.getUrl(); return u != null && u.startsWith(URL + "prueba/"); }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        // de la prueba se sale cerrando la app (quitarla de recientes), para no cortar un recorrido a medias
        if (PRUEBA.equals(i.getAction()) && !enPrueba()) web.loadUrl(direccion(i));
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
        if (code == 2) { gps(gpsNuevo); return; }
        String p = permiso();
        web.evaluateJavascript("window.__entrenoPermiso&&__entrenoPermiso('" + p + "')", null);
    }

    @Override protected void onDestroy() { if (AvisosReceiver.alListo == avisosListos) AvisosReceiver.alListo = null; super.onDestroy(); }

    /** Contesta a la web con la dirección de este móvil para los avisos, o null si no se pudo */
    private final Consumer<String> avisosListos = sub ->
            runOnUiThread(() -> this.web.evaluateJavascript("window.__entrenoAviso&&__entrenoAviso(" + sub + ")", null));

    private boolean gpsNuevo = false;

    /** Empieza a apuntar el recorrido y contesta a la web: ok, ahorro, aprox, no o apagado */
    private void gps(boolean nuevo) {
        String r;
        if (!GpsService.permiso(this))
            r = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ? "aprox" : "no";
        else if (!GpsService.encendido(this)) r = "apagado";
        else {
            getSharedPreferences("e", MODE_PRIVATE).edit().putBoolean("gpsPrueba", enPrueba()).apply();
            try { GpsService.empezar(this, nuevo); r = GpsService.ahorro(this) ? "ahorro" : "ok"; }
            catch (Exception e) { r = "no"; }
        }
        web.evaluateJavascript("window.__entrenoGps&&__entrenoGps('" + r + "')", null);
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

        /** Cuánto (en dp) hay que mover el centro de la web para que caiga en el centro de la pantalla, como el arranque */
        @JavascriptInterface public float centro() {
            if (Build.VERSION.SDK_INT < 30) return 0;
            android.graphics.Insets b = getWindowManager().getCurrentWindowMetrics().getWindowInsets().getInsetsIgnoringVisibility(
                    android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
            return (b.bottom - b.top) / 2f / getResources().getDisplayMetrics().density;
        }

        /** La web ya tiene su primera pantalla */
        @JavascriptInterface public void listo() { runOnUiThread(MainActivity.this::listo); }

        @JavascriptInterface public String permission() { return permiso(); }

        @JavascriptInterface public void requestPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && !"granted".equals(permiso())) {
                    getSharedPreferences("e", MODE_PRIVATE).edit().putBoolean("pedido", true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
                } else onRequestPermissionsResult(1, new String[0], new int[0]);
            });
        }

        /** Contar kilómetros: nuevo = recorrido desde cero; si no, sigue el que había */
        @JavascriptInterface public void gpsEmpezar(boolean nuevo) {
            runOnUiThread(() -> {
                gpsNuevo = nuevo;
                if (GpsService.permiso(MainActivity.this)) gps(nuevo);
                else requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 2);
            });
        }
        /** Avisos de tareas nuevas: la web pasa la clave del servidor y recibe la dirección en __entrenoAviso */
        @JavascriptInterface public void avisosAlta(String clave) {
            try {
                UnifiedPush.saveDistributor(MainActivity.this, getPackageName());
                UnifiedPush.register(MainActivity.this, AvisosReceiver.CUAL, null, clave);
            } catch (Exception e) { avisosListos.accept("null"); }
        }
        @JavascriptInterface public void avisosBaja() {
            try { UnifiedPush.unregister(MainActivity.this, AvisosReceiver.CUAL); } catch (Exception e) { }
        }

        @JavascriptInterface public void gpsParar() { GpsService.parar(MainActivity.this); }
        @JavascriptInterface public boolean gpsActivo() { return GpsService.activo; }
        /** Líneas «ms,lat,lon,altura,precisión,velocidad» a partir de esa posición */
        @JavascriptInterface public String gpsPuntos(int desde) { return GpsService.puntos(MainActivity.this, desde); }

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

        /** Menú de compartir del móvil, con un archivo (nombre no vacío), un texto o los dos */
        @JavascriptInterface public void compartir(String nombre, String mime, String b64, String texto) {
            try {
                Intent i = new Intent(Intent.ACTION_SEND).setType(mime);
                if (!texto.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, texto);
                if (!nombre.isEmpty()) {
                    java.io.File d = new java.io.File(getCacheDir(), "compartir");
                    d.mkdirs();
                    java.io.File[] viejos = d.listFiles(); // las de otros días; la de ahora puede estar leyéndola otra app
                    if (viejos != null) for (java.io.File v : viejos) if (System.currentTimeMillis() - v.lastModified() > 86400000L) v.delete();
                    java.io.File f = new java.io.File(d, new java.io.File(nombre).getName());
                    try (OutputStream o = new java.io.FileOutputStream(f)) { o.write(Base64.decode(b64, Base64.DEFAULT)); }
                    Uri u = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".compartir", f);
                    i.putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(android.content.ClipData.newRawUri(null, u)); // da permiso de lectura y enseña la miniatura
                }
                runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "No se pudo compartir", Toast.LENGTH_LONG).show());
            }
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
