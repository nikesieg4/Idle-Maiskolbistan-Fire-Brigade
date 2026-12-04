package app.maiskolbisoft.feuerwache

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

/**
 * Hülle für das Spiel "Idle Feuerwache Maisburg" (Maiskolbisoft).
 *
 * Das Spiel liegt in den App-Assets und kann per Inhalts-Update (web.zip)
 * ohne neue APK ausgetauscht werden. Die Herkunft bleibt dabei immer
 * https://appassets.androidplatform.net – deshalb bleibt der Spielstand
 * im localStorage erhalten.
 */
class MainActivity : android.app.Activity() {

    private lateinit var web: WebView
    private lateinit var aktualisierer: Aktualisierer
    private lateinit var inhalt: Inhalt

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(sparstand: Bundle?) {
        super.onCreate(sparstand)
        setTheme(R.style.Thema_Feuerwache)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.statusBarColor = Color.parseColor("#0B0B0F")
        window.navigationBarColor = Color.parseColor("#0B0B0F")

        inhalt = Inhalt(this)
        web = WebView(this)
        setContentView(web)
        randlos()

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            allowFileAccess = false
            allowContentAccess = false
            textZoom = 100
            useWideViewPort = true
            loadWithOverviewMode = true
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web.setBackgroundColor(Color.parseColor("#0B0B0F"))
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        web.overScrollMode = View.OVER_SCROLL_NEVER

        val lader = WebViewAssetLoader.Builder()
            .addPathHandler("/spiel/", inhalt.pfadBehandler())
            .build()

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(ansicht: WebView, anfrage: WebResourceRequest): WebResourceResponse? =
                lader.shouldInterceptRequest(anfrage.url)

            override fun shouldOverrideUrlLoading(ansicht: WebView, anfrage: WebResourceRequest): Boolean {
                val u = anfrage.url
                if (u.host == "appassets.androidplatform.net") return false
                // Außenlinks im Browser öffnen
                return try {
                    startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, u))
                    true
                } catch (f: Exception) { true }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean = true
        }

        aktualisierer = Aktualisierer(this, web, inhalt)
        web.addJavascriptInterface(Bruecke(this, aktualisierer, inhalt), "MKAPP")

        web.loadUrl("https://appassets.androidplatform.net/spiel/index.html")

        // Beim Start einmal nach Updates sehen (höchstens alle 6 Stunden)
        web.postDelayed({ aktualisierer.pruefen(false) }, 2500)

        zurueckTaste()
    }

    private fun randlos() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val s = WindowInsetsControllerCompat(window, web)
        s.hide(WindowInsetsCompat.Type.systemBars())
        s.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    private fun zurueckTaste() {
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { zurueck() }
        }
    }

    @Deprecated("Für ältere Geräte")
    override fun onBackPressed() = zurueck()

    private fun zurueck() {
        if (web.canGoBack()) { web.goBack(); return }
        AlertDialog.Builder(this)
            .setTitle(R.string.beenden_frage)
            .setPositiveButton(R.string.beenden) { _, _ -> finish() }
            .setNegativeButton(R.string.abbrechen, null)
            .show()
    }

    override fun onPause() {
        super.onPause()
        web.evaluateJavascript("window.dispatchEvent(new Event('pagehide'))", null)
        web.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        randlos()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    fun melde(text: String) = runOnUiThread { Toast.makeText(this, text, Toast.LENGTH_SHORT).show() }
}
