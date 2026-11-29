package com.nova.messenger.workers

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.storage.FirebaseStorage
import com.google.firebase.storage.storageMetadata
import kotlinx.coroutines.tasks.await
import java.security.MessageDigest
import java.util.UUID

class UploadWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val uriStr = inputData.getString(KEY_FILE_URI) ?: return Result.failure()
        val chatId = inputData.getString(KEY_CHAT_ID) ?: return Result.failure()
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return Result.failure()
        val uri = Uri.parse(uriStr)

        val (fileName, fileSize) = queryFileMeta(uri)
        if (fileSize <= 0L || fileSize > MAX_FILE_BYTES) {
            return Result.failure(workDataOf("error" to "Превышен лимит 2 ГБ (2 147 483 648 байт)"))
        }

        val sha256 = computeSha256(uri)
        val fileId = UUID.randomUUID().toString().replace("-", "")
        val mime = applicationContext.contentResolver.getType(uri) ?: "application/octet-stream"
        val storageRef = FirebaseStorage.getInstance().reference
            .child("chats/$chatId/files/$fileId/$fileName")

        val metadata = storageMetadata {
            contentType = mime
            setCustomMetadata("sha256", sha256)
            setCustomMetadata("uploaderUid", uid)
        }

        val uploadTask = storageRef.putFile(uri, metadata)
        uploadTask.addOnProgressListener { snap ->
            val pct = if (snap.totalByteCount > 0) {
                ((snap.bytesTransferred * 100) / snap.totalByteCount).toInt()
            } else 0
            setProgressAsync(workDataOf(KEY_PROGRESS to pct, KEY_BYTES to snap.bytesTransferred))
        }

        uploadTask.await()
        val downloadUrl = storageRef.downloadUrl.await().toString()

        val messageId = "m_${System.currentTimeMillis()}"
        FirebaseFirestore.getInstance()
            .collection("chats").document(chatId)
            .collection("messages").document(messageId)
            .set(
                mapOf(
                    "messageId" to messageId,
                    "chatId" to chatId,
                    "senderId" to uid,
                    "senderName" to (FirebaseAuth.getInstance().currentUser?.displayName ?: "NOVA"),
                    "type" to "file",
                    "text" to "Файл: $fileName",
                    "edited" to false,
                    "deleted" to false,
                    "pinned" to false,
                    "fileId" to fileId,
                    "fileName" to fileName,
                    "fileSize" to fileSize,
                    "fileMime" to mime,
                    "fileSha256" to sha256,
                    "fileUrl" to downloadUrl,
                    "status" to "sent",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

        return Result.success(workDataOf("fileId" to fileId, "sha256" to sha256, "downloadUrl" to downloadUrl))
    }

    private fun queryFileMeta(uri: Uri): Pair<String, Long> {
        var name = "nova_file"
        var size = 0L
        applicationContext.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
            if (cursor.moveToFirst()) {
                if (nameIdx >= 0) name = cursor.getString(nameIdx) ?: name
                if (sizeIdx >= 0) size = cursor.getLong(sizeIdx)
            }
        }
        return name to size
    }

    private fun computeSha256(uri: Uri): String {
        val md = MessageDigest.getInstance("SHA-256")
        val buf = ByteArray(1024 * 1024)
        applicationContext.contentResolver.openInputStream(uri)?.use { input ->
            var read: Int
            while (input.read(buf).also { read = it } != -1) {
                md.update(buf, 0, read)
            }
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    companion object {
        const val MAX_FILE_BYTES = 2_147_483_648L
        const val KEY_FILE_URI = "file_uri"
        const val KEY_CHAT_ID = "chat_id"
        const val KEY_PROGRESS = "progress"
        const val KEY_BYTES = "bytes"
    }
}
