package com.ilc.cidadao;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Diz se este APK foi gerado com o Firebase. Sem ele, pedir o registro dos avisos fecharia o app,
 * então a tela consulta aqui antes.
 */
@CapacitorPlugin(name = "PushStatus")
public class PushStatusPlugin extends Plugin {

    @PluginMethod
    public void ready(PluginCall call) {
        // O google-services.json vira o recurso "google_app_id" na compilação.
        int id = getContext().getResources().getIdentifier("google_app_id", "string", getContext().getPackageName());
        call.resolve(new JSObject().put("ready", id != 0));
    }
}
