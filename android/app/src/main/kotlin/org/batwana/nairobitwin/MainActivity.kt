package org.batwana.nairobitwin

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

/** Shows the bundled Nairobi Digital Twin. All maps and models come from the app itself. */
class MainActivity : Activity() {
    private lateinit var frame: FrameLayout
    private var web: WebView? = null
    private var lastStop = 0L
    private val site by lazy { BundledSite(assets) }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        frame = FrameLayout(this)
        frame.setBackgroundColor(NIGHT)
        setContentView(frame)
        // Two WebViews' worth of memory is never needed, so the old page is not kept, only its address.
        val address = state?.getString(ADDRESS) ?: BundledSite.HOME
        if (webViewVersion() in 1 until OLDEST_WEBVIEW) notice(R.string.update_webview, R.string.update) { openLink(Uri.parse(WEBVIEW_PAGE)) }
        else open(address)
    }

    private fun open(address: String) {
        val view = WebView(this)
        view.setBackgroundColor(NIGHT)
        view.overScrollMode = View.OVER_SCROLL_NEVER
        with(view.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true // the page remembers that its controls guide was read
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportZoom(false)
            textZoom = 100
        }
        view.webViewClient = Client()
        frame.removeAllViews()
        frame.addView(view, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        web = view
        view.loadUrl(address)
    }

    private inner class Client : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse = site.answer(request.url)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == BundledSite.HOST) return false
            // Sources and references open in the browser, and only when tapped.
            if (request.hasGesture()) openLink(request.url)
            return true
        }

        /** Android ended the page's process, usually for lack of memory. Start again once; if it recurs, ask. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            val address = view.url ?: BundledSite.HOME
            val now = SystemClock.elapsedRealtime()
            val again = lastStop != 0L && now - lastStop < 120_000
            lastStop = now
            frame.removeAllViews()
            view.destroy()
            if (web === view) web = null
            if (again) notice(R.string.stopped, R.string.retry) { lastStop = 0L; open(address) } else open(address)
            return true
        }
    }

    private fun notice(message: Int, action: Int, onAction: () -> Unit) {
        val pad = (24 * resources.displayMetrics.density).toInt()
        val text = TextView(this)
        text.setText(message); text.setTextColor(Color.WHITE); text.textSize = 17f; text.gravity = Gravity.CENTER
        val button = Button(this)
        button.setText(action); button.setOnClickListener { onAction() }
        val column = LinearLayout(this)
        column.orientation = LinearLayout.VERTICAL; column.gravity = Gravity.CENTER; column.setPadding(pad, pad, pad, pad)
        column.addView(text, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        val below = LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT); below.topMargin = pad
        column.addView(button, below)
        frame.removeAllViews()
        frame.addView(column, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    }

    private fun openLink(link: Uri) {
        if (link.scheme != "https" && link.scheme != "http") return
        try { startActivity(Intent(Intent.ACTION_VIEW, link)) }
        catch (e: ActivityNotFoundException) { Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show() }
    }

    /** Major version of the installed WebView, or 0 when it cannot be read. */
    private fun webViewVersion(): Int = WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0

    // A paused WebView stops drawing, so the city uses no power in the background.
    override fun onPause() { web?.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); web?.onResume() }
    override fun onSaveInstanceState(out: Bundle) { super.onSaveInstanceState(out); web?.url?.let { out.putString(ADDRESS, it) } }
    override fun onDestroy() { frame.removeAllViews(); web?.destroy(); web = null; super.onDestroy() }

    @Deprecated("Still the plain way back for an Activity that targets Android 14")
    override fun onBackPressed() {
        val view = web
        if (view != null && view.canGoBack()) view.goBack() else @Suppress("DEPRECATION") super.onBackPressed()
    }

    private companion object {
        const val ADDRESS = "address"
        const val NIGHT = 0xFF081015.toInt()
        /** The build uses ES2022 modules and WebGL 2. */
        const val OLDEST_WEBVIEW = 100
        const val WEBVIEW_PAGE = "https://play.google.com/store/apps/details?id=com.google.android.webview"
    }
}
