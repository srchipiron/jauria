package club.jauria.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

/**
 * «Compartir con el móvil bloqueado» (v0.73.0). La web (components/movil-bloqueado.tsx) pide un pase para la salida y
 * abre `<id de la app>://ubicacion?pase=…&titulo=…`. Esta pantalla, transparente, pide el permiso de ubicación (y el de
 * avisos en Android 13 o más) y arranca UbicacionService, que la manda con la pantalla apagada. Luego se cierra y se
 * vuelve a la web.
 */
public class UbicacionActivity extends Activity {
    private static final int PEDIR = 1;
    private String pase;
    private String titulo;

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);
        Uri datos = getIntent().getData();
        pase = datos == null ? null : datos.getQueryParameter("pase");
        titulo = datos == null ? null : datos.getQueryParameter("titulo");
        if (pase == null || !pase.matches("[0-9a-f]{64}")) {
            finish();
            return;
        }
        if (Build.VERSION.SDK_INT < 23) {
            arrancar();
            return;
        }
        List<String> falta = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            falta.add(Manifest.permission.ACCESS_FINE_LOCATION);
            falta.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            falta.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (falta.isEmpty()) arrancar();
        else requestPermissions(falta.toArray(new String[0]), PEDIR);
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] resultados) {
        super.onRequestPermissionsResult(codigo, permisos, resultados);
        if (Build.VERSION.SDK_INT < 23) return;
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            arrancar();
            return;
        }
        if (!shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION)) {
            // Dijo «No volver a preguntar»: solo se puede dar en los ajustes de la app.
            Toast.makeText(this, "Dale a Jauría permiso de ubicación en «Permisos» y vuelve a pulsar.", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        } else {
            Toast.makeText(this, "Sin permiso de ubicación no se puede compartir.", Toast.LENGTH_LONG).show();
        }
        finish();
    }

    private void arrancar() {
        Intent servicio = new Intent(this, UbicacionService.class)
                .setAction(UbicacionService.EMPEZAR)
                .putExtra(UbicacionService.PASE, pase)
                .putExtra(UbicacionService.TITULO, titulo == null ? "la salida" : titulo);
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(servicio);
            else startService(servicio);
            Toast.makeText(this, "Compartiendo tu ubicación. Ya puedes bloquear el móvil.", Toast.LENGTH_LONG).show();
        } catch (RuntimeException e) {
            Toast.makeText(this, "Android no ha dejado empezar. Prueba otra vez con la app abierta.", Toast.LENGTH_LONG).show();
        }
        finish();
    }
}
