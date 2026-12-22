package com.diegocanicas.entreno;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

/** Notificación del descanso hecha por Android: cuenta atrás en vivo del propio sistema y aviso al terminar. */
final class Rest {
    static final String CH_REST = "descanso", CH_FIN = "descanso-fin";
    static final int ID_REST = 1, ID_FIN = 2;
    static final long[] VIB = {0, 400, 150, 400, 150, 400};

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel r = new NotificationChannel(CH_REST, "Descanso en curso", NotificationManager.IMPORTANCE_DEFAULT);
        r.setDescription("Tiempo que queda de descanso, también con el móvil bloqueado");
        r.setSound(null, null);
        r.enableVibration(false);
        r.setShowBadge(false);
        r.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(r);
        NotificationChannel f = new NotificationChannel(CH_FIN, "Descanso terminado", NotificationManager.IMPORTANCE_HIGH);
        f.setDescription("Aviso con vibración cuando acaba el descanso");
        f.enableVibration(true);
        f.setVibrationPattern(VIB);
        f.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).build());
        f.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(f);
    }

    static boolean enabled(Context c) { return c.getSystemService(NotificationManager.class).areNotificationsEnabled(); }

    static String clk(long s) { s = Math.max(0, s); return (s / 60) + ":" + String.format("%02d", s % 60); }

    static PendingIntent abrir(Context c) {
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static PendingIntent alarma(Context c, String who, int flags) {
        Intent i = new Intent(c, RestReceiver.class).putExtra("who", who);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_IMMUTABLE | flags);
    }

    /** Mismos datos que la web manda a su ayudante: en marcha o no, fin (cuenta atrás) o inicio (cronómetro). */
    static void update(Context c, boolean on, long end, long start, int target, String who) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent old = alarma(c, "", PendingIntent.FLAG_NO_CREATE);
        if (old != null) { am.cancel(old); old.cancel(); }
        if (!on) { nm.cancel(ID_REST); return; }
        nm.cancel(ID_FIN);
        long now = System.currentTimeMillis();
        if (end > 0 && end <= now) { nm.cancel(ID_REST); return; }

        // Título «Descanso» y debajo «Tiempo restante: 01:39»; la cuenta la lleva el propio Android
        long base = android.os.SystemClock.elapsedRealtime() + ((end > 0 ? end : start) - now);
        android.widget.RemoteViews v = vista(c, R.layout.notif_descanso, base, end > 0);
        android.widget.RemoteViews g = vista(c, R.layout.notif_descanso_grande, base, end > 0);

        Notification.Builder b = new Notification.Builder(c, CH_REST)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(Color.parseColor("#6b1424"))
                .setContentTitle("Descanso")
                .setContentText(end > 0 ? "Tiempo restante" : "Cronómetro")
                .setCustomContentView(v)
                .setCustomBigContentView(g)
                .setStyle(new Notification.DecoratedCustomViewStyle())
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(abrir(c));
        if (end > 0) {
            b.setTimeoutAfter(end - now + 1500);
            PendingIntent pi = alarma(c, who, PendingIntent.FLAG_UPDATE_CURRENT);
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, end, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, end, pi);
        }
        try { nm.notify(ID_REST, b.build()); } catch (SecurityException e) { }
    }

    static android.widget.RemoteViews vista(Context c, int layout, long base, boolean atras) {
        android.widget.RemoteViews v = new android.widget.RemoteViews(c.getPackageName(), layout);
        v.setTextViewText(R.id.etiqueta, atras ? "Tiempo restante: " : "Tiempo: ");
        v.setChronometer(R.id.reloj, base, null, true);
        v.setChronometerCountDown(R.id.reloj, atras);
        return v;
    }

    /** Ha llegado la hora: quita la cuenta atrás y, si la app no está delante, avisa con vibración. */
    static void fin(Context c, String who) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(ID_REST);
        if (MainActivity.visible) return; // la app está delante: ella misma pita
        Notification n = new Notification.Builder(c, CH_FIN)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(Color.parseColor("#6b1424"))
                .setContentTitle("¡Descanso terminado!")
                .setContentText("A por la siguiente serie" + (who == null || who.isEmpty() ? "" : " · " + who))
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(abrir(c))
                .build();
        try { nm.notify(ID_FIN, n); } catch (SecurityException e) { }
    }

    static void cancelFin(Context c) { c.getSystemService(NotificationManager.class).cancel(ID_FIN); }
}
