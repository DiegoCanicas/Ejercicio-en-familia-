package com.diegocanicas.entreno;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class RestReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) { Rest.fin(c, i.getStringExtra("who")); }
}
