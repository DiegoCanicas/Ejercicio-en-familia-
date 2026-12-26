package com.diegocanicas.entreno;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import java.io.File;
import java.io.FileOutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;

/**
 * Apunta el recorrido del GPS mientras se entrena, también con la pantalla apagada (servicio en primer plano
 * con su notificación). Solo guarda los puntos en un archivo; los kilómetros los calcula la web al recogerlos.
 * No usa la ubicación si no se ha pulsado «Contar km con GPS».
 */
public class GpsService extends Service implements LocationListener {
    static final String CH = "gps";
    static final int ID = 3;
    private static final long CADA = 2000; // ms entre puntos
    static volatile boolean activo = false;

    private PowerManager.WakeLock despierto;

    static File archivo(Context c) { return new File(c.getFilesDir(), "gps.txt"); }

    static boolean permiso(Context c) { return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED; }

    static boolean encendido(Context c) {
        LocationManager lm = c.getSystemService(LocationManager.class);
        return lm != null && lm.isProviderEnabled(LocationManager.GPS_PROVIDER);
    }

    /** El ahorro de batería de algunos móviles apaga el GPS al apagar la pantalla. */
    static boolean ahorro(Context c) {
        PowerManager pm = c.getSystemService(PowerManager.class);
        if (pm == null || !pm.isPowerSaveMode()) return false;
        if (Build.VERSION.SDK_INT < 28) return true;
        int m = pm.getLocationPowerSaveMode();
        return m != PowerManager.LOCATION_MODE_NO_CHANGE && m != PowerManager.LOCATION_MODE_FOREGROUND_ONLY;
    }

    static void empezar(Context c, boolean nuevo) {
        if (nuevo) archivo(c).delete();
        c.startForegroundService(new Intent(c, GpsService.class));
    }

    static void parar(Context c) { c.stopService(new Intent(c, GpsService.class)); }

    /** Puntos a partir de esa posición del archivo, en líneas enteras; vacío si no hay más. */
    static synchronized String puntos(Context c, int desde) {
        try (RandomAccessFile f = new RandomAccessFile(archivo(c), "r")) {
            long queda = f.length() - desde;
            if (desde < 0 || queda <= 0) return "";
            byte[] b = new byte[(int) Math.min(queda, 65536)];
            f.seek(desde);
            f.readFully(b);
            int n = b.length;
            while (n > 0 && b[n - 1] != '\n') n--;
            return new String(b, 0, n, StandardCharsets.US_ASCII);
        } catch (Exception e) { return ""; }
    }

    private static synchronized void apuntar(Context c, String linea) {
        try (FileOutputStream o = new FileOutputStream(archivo(c), true)) {
            o.write(linea.getBytes(StandardCharsets.US_ASCII));
        } catch (Exception e) { }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(ID, aviso(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(ID, aviso());
            if (!activo) {
                getSystemService(LocationManager.class).requestLocationUpdates(LocationManager.GPS_PROVIDER, CADA, 0f, this, Looper.getMainLooper());
                PowerManager pm = getSystemService(PowerManager.class);
                despierto = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nerve:gps");
                despierto.acquire(14 * 3600 * 1000L); // tope por si se queda olvidado
                activo = true;
            }
        } catch (Exception e) { // sin permiso, o Android no deja volver a empezar con la app cerrada
            stopSelf();
            return START_NOT_STICKY;
        }
        return START_STICKY;
    }

    private Notification aviso() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, "Contando kilómetros", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Se ve mientras el GPS apunta tu recorrido");
        ch.setShowBadge(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
        Notification.Builder b = new Notification.Builder(this, CH)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(Color.parseColor("#6b1424"))
                .setContentTitle("Contando kilómetros")
                .setContentText("Toca para ver los km o terminar")
                .setUsesChronometer(true)
                .setShowWhen(true)
                .setWhen(System.currentTimeMillis())
                .setOngoing(true)
                .setCategory(Notification.CATEGORY_SERVICE)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(Rest.abrir(this));
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }

    @Override
    public void onLocationChanged(Location l) {
        // hora del móvil y no la del satélite: la web la compara con la de empezar y pausar
        apuntar(this, System.currentTimeMillis() + "," + l.getLatitude() + "," + l.getLongitude() + ","
                + (l.hasAltitude() ? Math.round(l.getAltitude() * 10) / 10.0 : "") + ","
                + (l.hasAccuracy() ? Math.round(l.getAccuracy()) : 99) + ","
                + (l.hasSpeed() ? Math.round(l.getSpeed() * 100) / 100.0 : "") + "\n");
    }

    // En Android 8 a 10 hay que tenerlos escritos o la app se cierra al apagar la ubicación
    @Override public void onStatusChanged(String p, int s, Bundle b) { }
    @Override public void onProviderEnabled(String p) { }
    @Override public void onProviderDisabled(String p) { }

    @Override
    public void onDestroy() {
        activo = false;
        try { getSystemService(LocationManager.class).removeUpdates(this); } catch (Exception e) { }
        if (despierto != null && despierto.isHeld()) despierto.release();
        super.onDestroy();
    }
}
