package com.nova.messenger.services

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.nova.messenger.R

class NotificationService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return
        FirebaseFirestore.getInstance()
            .collection("users").document(uid)
            .collection("devices").document(Build.MODEL.replace(" ", "_"))
            .set(mapOf("fcmToken" to token, "platform" to "android"))
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        ensureChannels(this)
        val type = message.data["type"] ?: "chat_message"
        val channelId = if (type == "incoming_call") CHANNEL_CALLS else CHANNEL_MESSAGES
        val title = message.notification?.title ?: message.data["callerName"] ?: "NOVA MESSENGER"
        val body = message.notification?.body ?: if (type == "incoming_call") "Входящий звонок WebRTC" else "Новое сообщение"

        val notif = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()

        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify((System.currentTimeMillis() % 100000).toInt(), notif)
    }

    companion object {
        const val CHANNEL_MESSAGES = "nova_messages"
        const val CHANNEL_CALLS = "nova_calls"
        const val CHANNEL_TRANSFERS = "nova_transfers"

        fun ensureChannels(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.createNotificationChannels(
                    listOf(
                        NotificationChannel(CHANNEL_MESSAGES, context.getString(R.string.messages_channel_name), NotificationManager.IMPORTANCE_HIGH),
                        NotificationChannel(CHANNEL_CALLS, context.getString(R.string.calls_channel_name), NotificationManager.IMPORTANCE_HIGH),
                        NotificationChannel(CHANNEL_TRANSFERS, "Передача файлов", NotificationManager.IMPORTANCE_LOW)
                    )
                )
            }
        }
    }
}
