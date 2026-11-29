package com.nova.messenger.workers

import android.content.Context
import android.os.Environment
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.google.firebase.storage.FirebaseStorage
import kotlinx.coroutines.tasks.await
import java.io.File
import java.security.MessageDigest

class DownloadWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val storagePath = inputData.getString(KEY_STORAGE_PATH) ?: return Result.failure()
        val fileName = inputData.getString(KEY_FILE_NAME) ?: "nova_download"
        val expectedSha256 = inputData.getString(KEY_SHA256)

        val outDir = applicationContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
            ?: applicationContext.filesDir
        val outFile = File(outDir, fileName)

        FirebaseStorage.getInstance().reference.child(storagePath)
            .getFile(outFile)
            .addOnProgressListener { snap ->
                val pct = if (snap.totalByteCount > 0) {
                    ((snap.bytesTransferred * 100) / snap.totalByteCount).toInt()
                } else 0
                setProgressAsync(workDataOf("progress" to pct))
            }
            .await()

        if (!expectedSha256.isNullOrBlank()) {
            val md = MessageDigest.getInstance("SHA-256")
            outFile.inputStream().use { stream ->
                val buf = ByteArray(1024 * 1024)
                var read: Int
                while (stream.read(buf).also { read = it } != -1) {
                    md.update(buf, 0, read)
                }
            }
            val actual = md.digest().joinToString("") { "%02x".format(it) }
            if (!actual.equals(expectedSha256, ignoreCase = true)) {
                outFile.delete()
                return Result.failure(workDataOf("error" to "SHA-256 mismatch"))
            }
        }

        return Result.success(workDataOf("localPath" to outFile.absolutePath))
    }

    companion object {
        const val KEY_STORAGE_PATH = "storage_path"
        const val KEY_FILE_NAME = "file_name"
        const val KEY_SHA256 = "expected_sha256"
    }
}
