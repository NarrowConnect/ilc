package com.ilc.cidadao;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** Quando a tela foi refeita pela última vez, para não repetir sem fim. */
    private static long rebuiltAt = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkUpdaterPlugin.class);
        registerPlugin(PushStatusPlugin.class);
        registerPlugin(LandscapePlugin.class);
        super.onCreate(savedInstanceState);
        // O Android encerra a parte que desenha a página quando falta memória ou quando o WebView é atualizado.
        // Sem isto o app fecha ou volta preto; aqui a tela é refeita e o site abre de novo.
        bridge.addWebViewListener(
            new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    long now = SystemClock.elapsedRealtime();
                    if (rebuiltAt > 0 && now - rebuiltAt < 10_000) return false;
                    rebuiltAt = now;
                    runOnUiThread(MainActivity.this::recreate);
                    return true;
                }
            }
        );
    }
}
