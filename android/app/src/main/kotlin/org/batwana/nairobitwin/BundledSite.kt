package org.batwana.nairobitwin

import android.content.res.AssetManager
import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.IOException

/** Answers every request of the page from the app's own files, and refuses all others. */
class BundledSite(private val assets: AssetManager) {
    fun answer(address: Uri): WebResourceResponse {
        val path = pathOf(address.scheme, address.host, address.path) ?: return empty(403, "Forbidden")
        return try { WebResourceResponse(typeOf(path), if (isText(path)) "utf-8" else null, 200, "OK", HEADERS, assets.open("web/$path")) }
        catch (e: IOException) { empty(404, "Not Found") }
    }

    private fun empty(status: Int, reason: String) = WebResourceResponse("text/plain", "utf-8", status, reason, HEADERS, ByteArrayInputStream(ByteArray(0)))

    companion object {
        /** Reserved by Google for content inside an app; it never resolves on the internet. */
        const val HOST = "appassets.androidplatform.net"
        const val HOME = "https://$HOST/index.html"
        private val HEADERS = mapOf("Cache-Control" to "no-store", "X-Content-Type-Options" to "nosniff")

        fun pathOf(scheme: String?, host: String?, path: String?): String? {
            if (scheme != "https" || host != HOST) return null
            val clean = path.orEmpty().trimStart('/').ifEmpty { "index.html" }
            return if (clean.split('/').any { it == ".." || it == "." || it.isEmpty() }) null else clean
        }
        /** Module scripts run only with a JavaScript type. */
        fun typeOf(path: String) = when (path.substringAfterLast('.').lowercase()) {
            "html" -> "text/html"; "js", "mjs" -> "text/javascript"; "css" -> "text/css"; "json" -> "application/json"
            "svg" -> "image/svg+xml"; "png" -> "image/png"; "jpg", "jpeg" -> "image/jpeg"; "webp" -> "image/webp"; "woff2" -> "font/woff2"
            "txt", "md" -> "text/plain"; else -> "application/octet-stream"
        }
        private fun isText(path: String) = typeOf(path).let { it.startsWith("text/") || it == "application/json" || it == "image/svg+xml" }
    }
}
