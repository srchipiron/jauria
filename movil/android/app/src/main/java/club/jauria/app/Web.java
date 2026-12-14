package club.jauria.app;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Llamadas a la web de Jauría desde las piezas nativas (sin sesión: llevan su pase). Siempre fuera del hilo principal. */
final class Web {
    private Web() {}

    /** POST con JSON; devuelve la respuesta en JSON, o null si no es un 200. Lanza si no hay red. */
    static JSONObject json(String direccion, JSONObject cuerpo) throws IOException, org.json.JSONException {
        HttpURLConnection conexion = (HttpURLConnection) new URL(direccion).openConnection();
        try {
            conexion.setRequestMethod("POST");
            conexion.setConnectTimeout(10_000);
            conexion.setReadTimeout(10_000);
            conexion.setDoOutput(true);
            conexion.setRequestProperty("Content-Type", "application/json");
            try (OutputStream salida = conexion.getOutputStream()) {
                salida.write(cuerpo.toString().getBytes(StandardCharsets.UTF_8));
            }
            return leer(conexion);
        } finally {
            conexion.disconnect();
        }
    }

    /** POST multipart con unos campos de texto y un fichero. Devuelve el código HTTP y lo que contestó (o null). */
    static Object[] fichero(String direccion, String[][] campos, String nombreDelCampo, String tipo, byte[] datos) throws IOException {
        String limite = "jauria" + UUID.randomUUID().toString().replace("-", "");
        HttpURLConnection conexion = (HttpURLConnection) new URL(direccion).openConnection();
        try {
            conexion.setRequestMethod("POST");
            conexion.setConnectTimeout(15_000);
            conexion.setReadTimeout(30_000);
            conexion.setDoOutput(true);
            conexion.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + limite);
            ByteArrayOutputStream cuerpo = new ByteArrayOutputStream();
            for (String[] campo : campos) {
                escribir(cuerpo, "--" + limite + "\r\nContent-Disposition: form-data; name=\"" + campo[0] + "\"\r\n\r\n" + campo[1] + "\r\n");
            }
            escribir(cuerpo, "--" + limite + "\r\nContent-Disposition: form-data; name=\"" + nombreDelCampo + "\"; filename=\"voz.m4a\"\r\n"
                    + "Content-Type: " + tipo + "\r\n\r\n");
            cuerpo.write(datos);
            escribir(cuerpo, "\r\n--" + limite + "--\r\n");
            conexion.setFixedLengthStreamingMode(cuerpo.size());
            try (OutputStream salida = conexion.getOutputStream()) {
                cuerpo.writeTo(salida);
            }
            int codigo = conexion.getResponseCode();
            JSONObject respuesta = null;
            try {
                respuesta = codigo == 200 ? leer(conexion) : null;
            } catch (org.json.JSONException e) {
                // Sin JSON: se queda en null.
            }
            return new Object[] {codigo, respuesta};
        } finally {
            conexion.disconnect();
        }
    }

    private static void escribir(ByteArrayOutputStream destino, String texto) {
        byte[] bytes = texto.getBytes(StandardCharsets.UTF_8);
        destino.write(bytes, 0, bytes.length);
    }

    private static JSONObject leer(HttpURLConnection conexion) throws IOException, org.json.JSONException {
        if (conexion.getResponseCode() != 200) return null;
        ByteArrayOutputStream texto = new ByteArrayOutputStream();
        try (InputStream entrada = conexion.getInputStream()) {
            byte[] trozo = new byte[4096];
            int leidos;
            while ((leidos = entrada.read(trozo)) > 0) texto.write(trozo, 0, leidos);
        }
        return new JSONObject(texto.toString("UTF-8"));
    }
}
