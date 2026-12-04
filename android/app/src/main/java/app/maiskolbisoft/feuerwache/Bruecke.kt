package app.maiskolbisoft.feuerwache

import android.webkit.JavascriptInterface

/** Brücke zwischen Spiel (JavaScript) und App. Im Spiel erreichbar als window.MKAPP */
class Bruecke(
    private val tat: MainActivity,
    private val aktualisierer: Aktualisierer,
    private val inhalt: Inhalt,
) {
    @JavascriptInterface
    fun updatePruefen(manuell: Boolean) = aktualisierer.pruefen(manuell)

    @JavascriptInterface
    fun version(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun versionsNummer(): Int = BuildConfig.VERSION_CODE

    @JavascriptInterface
    fun inhaltVersion(): Int = inhalt.version()

    @JavascriptInterface
    fun istApp(): Boolean = true

    @JavascriptInterface
    fun melde(text: String) = tat.melde(text)
}
