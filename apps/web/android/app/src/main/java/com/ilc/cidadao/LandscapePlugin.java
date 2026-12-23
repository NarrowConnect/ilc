package com.ilc.cidadao;

import android.content.pm.ActivityInfo;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Deita a tela durante a partida dos Infiltrados e devolve o giro ao aparelho quando ela acaba. */
@CapacitorPlugin(name = "Landscape")
public class LandscapePlugin extends Plugin {

    @PluginMethod
    public void set(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            getActivity()
                .setRequestedOrientation(
                    on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
                );
            call.resolve();
        });
    }
}
