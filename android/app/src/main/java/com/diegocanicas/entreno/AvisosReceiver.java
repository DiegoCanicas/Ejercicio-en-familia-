package com.diegocanicas.entreno;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.Color;

import org.json.JSONObject;
import org.unifiedpush.android.connector.FailedReason;
import org.unifiedpush.android.connector.MessagingReceiver;
import org.unifiedpush.android.connector.data.PushEndpoint;
import org.unifiedpush.android.connector.data.PushMessage;

import java.nio.charset.StandardCharsets;
import java.util.function.Consumer;

/** Avisos de tareas nuevas de casa: llegan del servidor de avisos aunque la app esté cerrada. */
public class AvisosReceiver extends MessagingReceiver {
    static final String CUAL = "tareas", CANAL = "tareas";
    /** Recibe el alta de este móvil en JSON ({endpoint, keys}), o «null» si no se pudo. Solo con la app abierta. */
    static volatile Consumer<String> alListo;

    static void canal(Context c) {
        NotificationChannel n = new NotificationChannel(CANAL, "Tareas nuevas", NotificationManager.IMPORTANCE_HIGH);
        n.setDescription("Cuando alguien de casa añade tareas");
        c.getSystemService(NotificationManager.class).createNotificationChannel(n);
    }

    private static void contestar(String s) { Consumer<String> f = alListo; if (f != null) f.accept(s); }

    @Override
    public void onNewEndpoint(Context c, PushEndpoint e, String cual) {
        try {
            contestar(new JSONObject().put("endpoint", e.getUrl()).put("keys", new JSONObject()
                    .put("p256dh", e.getPubKeySet().getPubKey()).put("auth", e.getPubKeySet().getAuth())).toString());
        } catch (Exception x) { contestar("null"); }
    }

    @Override public void onRegistrationFailed(Context c, FailedReason r, String cual) { contestar("null"); }
    @Override public void onUnregistered(Context c, String cual) { }

    @Override
    public void onMessage(Context c, PushMessage m, String cual) {
        if (!m.getDecrypted()) return;
        try {
            JSONObject o = new JSONObject(new String(m.getContent(), StandardCharsets.UTF_8));
            String txt = o.optString("body");
            canal(c);
            Notification n = new Notification.Builder(c, CANAL)
                    .setSmallIcon(R.drawable.ic_stat)
                    .setColor(Color.parseColor("#6b1424"))
                    .setContentTitle(o.optString("title", "Tareas nuevas"))
                    .setContentText(txt)
                    .setStyle(new Notification.BigTextStyle().bigText(txt))
                    .setAutoCancel(true)
                    .setContentIntent(Rest.abrir(c))
                    .build();
            c.getSystemService(NotificationManager.class).notify(o.optString("tag", "tareas"), 3, n);
        } catch (Exception e) { }
    }
}
