package com.ilc.cidadao;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Atualiza o app sem sair dele: baixa o APK do próprio site, confere o arquivo e abre o instalador do Android.
 *
 * Só aceita HTTPS do endereço do app, em /downloads/. O SHA-256 confere o arquivo inteiro, e o pacote precisa
 * ser este app em versão mais nova. A assinatura quem confere é o Android, ao instalar por cima.
 */
@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    private static final long MAX_BYTES = 200L * 1024 * 1024;
    private final AtomicBoolean running = new AtomicBoolean(false);

    private static class UpdateException extends Exception {

        final String code;

        UpdateException(String code, String message) {
            super(message);
            this.code = code;
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent ask = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            startActivityForResult(call, ask, "afterPermission");
            return;
        }
        download(call);
    }

    @ActivityCallback
    private void afterPermission(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && getContext().getPackageManager().canRequestPackageInstalls()) {
            download(call);
        } else {
            call.reject("Permita instalar atualizações para continuar.", "PERMISSION");
        }
    }

    private void download(PluginCall call) {
        if (!running.compareAndSet(false, true)) {
            call.reject("A atualização já está sendo baixada.", "BUSY");
            return;
        }
        new Thread(() -> {
            try {
                File apk = fetch(call.getString("url", ""), call.getString("sha256", ""));
                check(apk);
                open(apk);
                call.resolve();
            } catch (UpdateException e) {
                call.reject(e.getMessage(), e.code);
            } catch (Exception e) {
                call.reject("Não foi possível baixar a atualização.", "DOWNLOAD", e);
            } finally {
                running.set(false);
            }
        })
            .start();
    }

    private File fetch(String path, String sha256) throws Exception {
        String server = getBridge().getServerUrl();
        if (server == null) throw new UpdateException("SOURCE", "Endereço do app desconhecido.");
        URL base = new URL(server);
        URL url = new URL(base, path);
        boolean trusted =
            "https".equals(url.getProtocol()) &&
            base.getHost().equalsIgnoreCase(url.getHost()) &&
            url.getPort() == base.getPort() &&
            url.getPath().startsWith("/downloads/");
        if (!trusted) throw new UpdateException("SOURCE", "Endereço de atualização recusado.");
        if (!sha256.matches("[0-9a-fA-F]{64}")) throw new UpdateException("CHECKSUM", "Atualização sem conferência.");

        Context ctx = getContext();
        File dir = new File(ctx.getCacheDir(), "updates");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("updates");
        File apk = new File(dir, "nacao-digital.apk");
        // Baixado antes e não instalado: aproveita.
        if (apk.isFile() && sha256.equalsIgnoreCase(hash(apk))) return apk;

        HttpURLConnection http = (HttpURLConnection) url.openConnection();
        // Sem seguir redirecionamento: o arquivo tem de vir deste endereço.
        http.setInstanceFollowRedirects(false);
        http.setConnectTimeout(20_000);
        http.setReadTimeout(30_000);
        try {
            if (http.getResponseCode() != 200) throw new UpdateException("DOWNLOAD", "O servidor não entregou a atualização.");
            long total = http.getContentLengthLong();
            long done = 0;
            int shown = -1;
            try (InputStream in = http.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                byte[] buf = new byte[64 * 1024];
                for (int n; (n = in.read(buf)) > 0; ) {
                    done += n;
                    if (done > MAX_BYTES) throw new UpdateException("DOWNLOAD", "Arquivo de atualização grande demais.");
                    out.write(buf, 0, n);
                    int pct = total > 0 ? (int) ((done * 100) / total) : 0;
                    if (pct != shown) {
                        shown = pct;
                        notifyListeners("progress", new JSObject().put("percent", pct));
                    }
                }
            }
        } finally {
            http.disconnect();
        }
        if (!sha256.equalsIgnoreCase(hash(apk))) {
            apk.delete();
            throw new UpdateException("CHECKSUM", "O arquivo chegou com defeito. Tente de novo.");
        }
        return apk;
    }

    private void check(File apk) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        String me = getContext().getPackageName();
        PackageInfo next = pm.getPackageArchiveInfo(apk.getPath(), 0);
        long current = PackageInfoCompat.getLongVersionCode(pm.getPackageInfo(me, 0));
        if (next == null || !me.equals(next.packageName) || PackageInfoCompat.getLongVersionCode(next) <= current) {
            apk.delete();
            throw new UpdateException("PACKAGE", "O arquivo não é uma versão mais nova deste aplicativo.");
        }
    }

    private void open(File apk) {
        Context ctx = getContext();
        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
    }

    private static String hash(File file) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buf = new byte[64 * 1024];
            for (int n; (n = in.read(buf)) > 0; ) md.update(buf, 0, n);
        }
        StringBuilder s = new StringBuilder();
        for (byte b : md.digest()) s.append(String.format(Locale.ROOT, "%02x", b));
        return s.toString();
    }
}
