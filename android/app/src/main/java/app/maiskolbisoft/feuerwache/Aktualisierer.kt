package app.maiskolbisoft.feuerwache

import android.app.AlertDialog
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.WebView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

/**
 * Autoupdate in zwei Stufen:
 *  1. Inhalts-Update: web.zip wird geladen und ersetzt die Spieldateien (kein Neuinstallieren nötig).
 *  2. App-Update: eine neue APK wird geladen und zur Installation angeboten.
 *
 * Die Beschreibung steht in update.json auf der Pages-Seite:
 * {
 *   "versionName": "1.0.1", "versionCode": 2,
 *   "apk": "https://…/feuerwache-1.0.1.apk", "apkSha256": "…",
 *   "inhaltVersion": 3, "inhalt": "https://…/web.zip", "inhaltSha256": "…",
 *   "hinweis": "Was ist neu"
 * }
 */
class Aktualisierer(
    private val tat: MainActivity,
    private val web: WebView,
    private val inhalt: Inhalt,
) {
    private val arbeiter = Executors.newSingleThreadExecutor()
    private val einstellungen = tat.getSharedPreferences("update", Context.MODE_PRIVATE)
    private var laeuft = false

    fun pruefen(manuell: Boolean) {
        if (laeuft) return
        val jetzt = System.currentTimeMillis()
        if (!manuell && jetzt - einstellungen.getLong("zuletzt", 0) < 6 * 3600_000L) return
        laeuft = true
        arbeiter.execute {
            try {
                val text = hole(BuildConfig.UPDATE_URL) ?: throw Exception("keine Antwort")
                val j = JSONObject(text)
                einstellungen.edit().putLong("zuletzt", jetzt).apply()

                // 1. Spieldateien
                val inhaltVersion = j.optInt("inhaltVersion", 0)
                val inhaltUrl = j.optString("inhalt", "")
                var inhaltNeu = false
                if (inhaltVersion > inhalt.version() && inhaltUrl.startsWith("https://")) {
                    inhaltNeu = inhaltLaden(inhaltUrl, j.optString("inhaltSha256", ""), inhaltVersion)
                }

                // 2. App selbst
                val nummer = j.optInt("versionCode", 0)
                val name = j.optString("versionName", "")
                val apk = j.optString("apk", "")
                tat.runOnUiThread {
                    laeuft = false
                    if (inhaltNeu) {
                        anJavaScript("inhalt-fertig", j.optString("spielVersion", name))
                        tat.melde(tat.getString(R.string.inhalt_geladen))
                    }
                    if (nummer > BuildConfig.VERSION_CODE && apk.startsWith("https://")) {
                        anJavaScript("apk-gefunden", name)
                        frageInstallieren(name, apk, j.optString("apkSha256", ""), j.optString("hinweis", ""))
                    } else if (manuell && !inhaltNeu) {
                        tat.melde(tat.getString(R.string.aktuell))
                    }
                }
            } catch (f: Exception) {
                tat.runOnUiThread {
                    laeuft = false
                    if (manuell) tat.melde(tat.getString(R.string.kein_netz))
                }
            }
        }
    }

    private fun anJavaScript(art: String, version: String) {
        val js = "window.dispatchEvent(new CustomEvent('mkapp-update',{detail:{art:'" +
            art.replace("'", "") + "',version:'" + version.replace("'", "") + "'}}))"
        web.evaluateJavascript(js, null)
    }

    private fun hole(adresse: String): String? {
        val v = URL(adresse).openConnection() as HttpURLConnection
        v.connectTimeout = 12000
        v.readTimeout = 12000
        v.setRequestProperty("Accept", "application/json")
        v.useCaches = false
        return try {
            if (v.responseCode != 200) null else v.inputStream.bufferedReader().use { it.readText() }
        } finally { v.disconnect() }
    }

    private fun inhaltLaden(adresse: String, sha: String, version: Int): Boolean {
        val zwischen = File(tat.cacheDir, "web-update.zip")
        if (!dateiLaden(adresse, zwischen, sha)) return false
        val ok = zwischen.inputStream().use { inhalt.einspielen(it, version) }
        zwischen.delete()
        return ok
    }

    private fun dateiLaden(adresse: String, ziel: File, sha: String): Boolean {
        return try {
            val v = URL(adresse).openConnection() as HttpURLConnection
            v.connectTimeout = 15000
            v.readTimeout = 60000
            v.instanceFollowRedirects = true
            if (v.responseCode != 200) { v.disconnect(); return false }
            ziel.parentFile?.mkdirs()
            val pruefer = MessageDigest.getInstance("SHA-256")
            v.inputStream.use { ein ->
                FileOutputStream(ziel).use { aus ->
                    val puffer = ByteArray(64 * 1024)
                    while (true) {
                        val n = ein.read(puffer)
                        if (n <= 0) break
                        pruefer.update(puffer, 0, n)
                        aus.write(puffer, 0, n)
                    }
                }
            }
            v.disconnect()
            if (sha.isNotBlank()) {
                val gemessen = pruefer.digest().joinToString("") { "%02x".format(it) }
                if (!gemessen.equals(sha.trim(), ignoreCase = true)) {
                    ziel.delete()
                    return false
                }
            }
            true
        } catch (f: Exception) {
            ziel.delete()
            false
        }
    }

    private fun frageInstallieren(version: String, apk: String, sha: String, hinweis: String) {
        val text = tat.getString(R.string.update_text, version) + if (hinweis.isBlank()) "" else "\n\n$hinweis"
        AlertDialog.Builder(tat)
            .setTitle(R.string.update_titel)
            .setMessage(text)
            .setPositiveButton(R.string.update_laden) { _, _ -> apkLaden(version, apk, sha) }
            .setNegativeButton(R.string.spaeter, null)
            .show()
    }

    private fun apkLaden(version: String, adresse: String, sha: String) {
        tat.melde(tat.getString(R.string.lade))
        arbeiter.execute {
            val ordner = File(tat.externalCacheDir ?: tat.cacheDir, "updates")
            ordner.mkdirs()
            ordner.listFiles()?.forEach { it.delete() }
            val ziel = File(ordner, "feuerwache-$version.apk")
            val ok = dateiLaden(adresse, ziel, sha)
            tat.runOnUiThread {
                if (!ok) { tat.melde(tat.getString(R.string.fehler_update)); return@runOnUiThread }
                installieren(ziel)
            }
        }
    }

    private fun installieren(datei: File) {
        if (Build.VERSION.SDK_INT >= 26 && !tat.packageManager.canRequestPackageInstalls()) {
            AlertDialog.Builder(tat)
                .setMessage(R.string.unbekannte_quellen)
                .setPositiveButton(R.string.installieren) { _, _ ->
                    tat.startActivity(
                        Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + tat.packageName)),
                    )
                }
                .setNegativeButton(R.string.abbrechen, null)
                .show()
            return
        }
        val uri = FileProvider.getUriForFile(tat, tat.packageName + ".dateien", datei)
        val absicht = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            tat.startActivity(absicht)
        } catch (f: Exception) {
            tat.melde(tat.getString(R.string.fehler_update))
        }
    }
}
