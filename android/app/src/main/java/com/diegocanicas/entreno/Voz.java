package com.diegocanicas.entreno;

import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.Locale;

/** Lee en voz alta las respuestas del asistente con la voz del móvil. Se usa siempre desde el hilo principal. */
class Voz {
    private final Context ctx;
    private final Runnable alTerminar;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private TextToSpeech tts;
    private boolean lista = false;
    private String espera; // texto pedido mientras la voz se prepara
    private int n = 0;

    Voz(Context c, Runnable alTerminar) { ctx = c.getApplicationContext(); this.alTerminar = alTerminar; }

    void decir(String t) {
        n++;
        if (tts == null) {
            espera = t;
            tts = new TextToSpeech(ctx, estado -> ui.post(() -> preparada(estado == TextToSpeech.SUCCESS)));
        } else if (lista) hablar(t);
        else espera = t;
    }

    private void preparada(boolean ok) {
        String t = espera;
        espera = null;
        if (tts == null) return;
        if (!ok) { tts.shutdown(); tts = null; if (t != null) alTerminar.run(); return; }
        lista = true;
        if (tts.setLanguage(new Locale("es", "ES")) < TextToSpeech.LANG_AVAILABLE) tts.setLanguage(new Locale("es"));
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { fin(id); }
            @Override public void onError(String id) { fin(id); }
        });
        if (t != null) hablar(t);
    }

    private void hablar(String t) {
        if (tts.speak(t, TextToSpeech.QUEUE_FLUSH, new Bundle(), String.valueOf(n)) != TextToSpeech.SUCCESS) alTerminar.run();
    }

    /** Solo cuenta el final de la última frase: si se interrumpió, ya no interesa */
    private void fin(String id) { ui.post(() -> { if (id.equals(String.valueOf(n))) alTerminar.run(); }); }

    void callar() { n++; espera = null; if (tts != null && lista) tts.stop(); }

    void cerrar() { callar(); if (tts != null) tts.shutdown(); tts = null; lista = false; }
}
