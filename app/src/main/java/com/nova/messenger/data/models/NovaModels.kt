package com.nova.messenger.data.models

data class NovaUser(
    val uid: String = "",
    val novaId: String = "",
    val nickname: String = "",
    val displayName: String = "",
    val photoUrl: String = "",
    val status: String = "На связи в NOVA",
    val bio: String = "",
    val online: Boolean = true
)

data class NovaMessageModel(
    val messageId: String = "",
    val chatId: String = "",
    val senderId: String = "",
    val senderName: String = "",
    val type: String = "text",
    val text: String = "",
    val fileName: String? = null,
    val fileSize: Long = 0L,
    val fileSha256: String? = null,
    val fileUrl: String? = null,
    val gifUrl: String? = null,
    val status: String = "sent",
    val createdAtMs: Long = System.currentTimeMillis()
)

data class NovaCallModel(
    val callId: String = "",
    val chatId: String = "",
    val callerId: String = "",
    val callerName: String = "",
    val type: String = "video",
    val status: String = "ringing",
    val isScreenSharing: Boolean = false
)
