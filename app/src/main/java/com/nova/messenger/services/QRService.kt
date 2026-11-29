package com.nova.messenger.services

import android.graphics.Bitmap
import android.graphics.Color
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter

object QRService {
    fun generateQrBitmap(content: String, sizePx: Int = 512): Bitmap {
        val bitMatrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx)
        val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        for (x in 0 until sizePx) {
            for (y in 0 until sizePx) {
                bmp.setPixel(x, y, if (bitMatrix[x, y]) Color.BLACK else Color.WHITE)
            }
        }
        return bmp
    }

    fun parseSafeNovaUri(raw: String): Pair<String, String>? {
        val trimmed = raw.trim()
        val userRegex = Regex("^(?:nova://user/)?(NOVA-[A-Z0-9]{4}-[A-Z0-9]{4})$", RegexOption.IGNORE_CASE)
        userRegex.find(trimmed)?.let { return "user" to it.groupValues[1].uppercase() }

        val groupRegex = Regex("^nova://group/([a-zA-Z0-9_-]{3,64})$")
        groupRegex.find(trimmed)?.let { return "group" to it.groupValues[1] }

        val callRegex = Regex("^nova://call/([a-zA-Z0-9_-]{3,64})$")
        callRegex.find(trimmed)?.let { return "call" to it.groupValues[1] }

        return null
    }
}
