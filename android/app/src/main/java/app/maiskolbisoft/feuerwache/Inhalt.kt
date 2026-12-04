package app.maiskolbisoft.feuerwache

import android.content.Context
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.util.zip.ZipInputStream

/**
 * Liefert die Spieldateien aus – zuerst aus dem heruntergeladenen Ordner
 * (files/web), sonst aus den App-Assets (assets/web).
 * So lässt sich das Spiel aktualisieren, ohne eine neue APK zu installieren.
 */
class Inhalt(private val ctx: Context) {

    private val ordner: File get() = File(ctx.filesDir, "web")
    private val neuOrdner: File get() = File(ctx.filesDir, "web-neu")
    private val altOrdner: File get() = File(ctx.filesDir, "web-alt")
    private val einstellungen = ctx.getSharedPreferences("inhalt", Context.MODE_PRIVATE)

    fun version(): Int = einstellungen.getInt("version", eingebauteVersion())

    private fun eingebauteVersion(): Int = try {
        val t = ctx.assets.open("web/version.json").bufferedReader().use { it.readText() }
        Regex("\"inhaltVersion\"\\s*:\\s*(\\d+)").find(t)?.groupValues?.get(1)?.toInt() ?: 1
    } catch (f: Exception) { 1 }

    fun pfadBehandler(): WebViewAssetLoader.PathHandler {
        val assets = WebViewAssetLoader.AssetsPathHandler(ctx)
        return WebViewAssetLoader.PathHandler { pfad ->
            val sauber = pfad.trimStart('/').ifEmpty { "index.html" }
            val datei = File(ordner, sauber)
            if (ordner.exists() && datei.exists() && datei.canonicalPath.startsWith(ordner.canonicalPath)) {
                try {
                    WebResourceResponse(typ(sauber), null, datei.inputStream())
                } catch (f: Exception) {
                    assets.handle("web/$sauber")
                }
            } else {
                assets.handle("web/$sauber")
            }
        }
    }

    private fun typ(pfad: String): String = when {
        pfad.endsWith(".html") -> "text/html"
        pfad.endsWith(".js") -> "text/javascript"
        pfad.endsWith(".css") -> "text/css"
        pfad.endsWith(".json") || pfad.endsWith(".webmanifest") -> "application/json"
        pfad.endsWith(".svg") -> "image/svg+xml"
        pfad.endsWith(".png") -> "image/png"
        pfad.endsWith(".jpg") || pfad.endsWith(".jpeg") -> "image/jpeg"
        pfad.endsWith(".ttf") -> "font/ttf"
        pfad.endsWith(".woff2") -> "font/woff2"
        else -> "application/octet-stream"
    }

    /**
     * Entpackt ein heruntergeladenes web.zip und schaltet es scharf.
     * Schützt vor Zip-Slip und tauscht erst um, wenn index.html vorhanden ist.
     */
    fun einspielen(strom: InputStream, version: Int): Boolean {
        neuOrdner.deleteRecursively()
        neuOrdner.mkdirs()
        val wurzel = neuOrdner.canonicalPath
        try {
            ZipInputStream(strom.buffered()).use { zip ->
                var eintrag = zip.nextEntry
                while (eintrag != null) {
                    val name = eintrag.name.removePrefix("web/").removePrefix("./")
                    if (name.isNotEmpty() && !name.startsWith("..")) {
                        val ziel = File(neuOrdner, name)
                        if (!ziel.canonicalPath.startsWith(wurzel)) throw SecurityException("Ungültiger Pfad im Archiv")
                        if (eintrag.isDirectory) {
                            ziel.mkdirs()
                        } else {
                            ziel.parentFile?.mkdirs()
                            FileOutputStream(ziel).use { aus -> zip.copyTo(aus, 32 * 1024) }
                        }
                    }
                    zip.closeEntry()
                    eintrag = zip.nextEntry
                }
            }
        } catch (f: Exception) {
            neuOrdner.deleteRecursively()
            return false
        }
        if (!File(neuOrdner, "index.html").exists()) {
            neuOrdner.deleteRecursively()
            return false
        }
        altOrdner.deleteRecursively()
        if (ordner.exists() && !ordner.renameTo(altOrdner)) {
            ordner.deleteRecursively()
        }
        if (!neuOrdner.renameTo(ordner)) {
            altOrdner.renameTo(ordner)
            return false
        }
        altOrdner.deleteRecursively()
        einstellungen.edit().putInt("version", version).apply()
        return true
    }

    fun zuruecksetzen() {
        ordner.deleteRecursively()
        einstellungen.edit().remove("version").apply()
    }
}
