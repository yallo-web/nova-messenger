package com.nova.messenger.services

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await
import java.security.MessageDigest

class AuthService(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance(),
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    fun currentUid(): String? = auth.currentUser?.uid

    suspend fun signInWithGoogle(activityContext: Context): Result<String> = runCatching {
        val webClientResId = activityContext.resources.getIdentifier(
            "default_web_client_id",
            "string",
            activityContext.packageName
        )
        require(webClientResId != 0) { "Google Sign-In not configured in google-services.json" }
        val credentialManager = CredentialManager.create(activityContext)
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(activityContext.getString(webClientResId))
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        val result = credentialManager.getCredential(activityContext, request)
        val googleCred = GoogleIdTokenCredential.createFrom(result.credential.data)
        val firebaseCred = GoogleAuthProvider.getCredential(googleCred.idToken, null)
        val authResult = auth.signInWithCredential(firebaseCred).await()
        val user = authResult.user ?: error("Firebase user null")
        ensureProfileDocument(user.uid, user.displayName ?: "NOVA User", user.email ?: "", user.photoUrl?.toString() ?: "")
        user.uid
    }

    private suspend fun ensureProfileDocument(uid: String, name: String, email: String, photoUrl: String) {
        val userDoc = db.collection("users").document(uid)
        val snap = userDoc.get().await()
        if (!snap.exists()) {
            val novaId = generateNovaId(uid)
            val nickname = email.substringBefore("@").replace(Regex("[^a-zA-Z0-9_]"), "_").take(24)
            val batch = db.batch()
            batch.set(userDoc, mapOf(
                "uid" to uid,
                "novaId" to novaId,
                "nickname" to if (nickname.length >= 2) nickname else "nova_${uid.take(5)}",
                "displayName" to name.take(80),
                "photoUrl" to photoUrl.take(1000),
                "status" to "На связи в NOVA",
                "bio" to "",
                "online" to true,
                "lastSeen" to FieldValue.serverTimestamp(),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            ))
            batch.set(userDoc.collection("private").document("info"), mapOf(
                "uid" to uid,
                "email" to email.take(200),
                "hideOnline" to false,
                "hideLastSeen" to false,
                "allowCallsFrom" to "everyone",
                "allowGroupInvites" to "everyone",
                "theme" to "dark",
                "language" to "ru",
                "updatedAt" to FieldValue.serverTimestamp()
            ))
            batch.commit().await()
        }
    }

    private fun generateNovaId(seed: String): String {
        val alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        val digest = MessageDigest.getInstance("SHA-256").digest(seed.toByteArray())
        val chars = (0 until 8).map { idx ->
            alphabet[(digest[idx].toInt() and 0xFF) % alphabet.length]
        }.joinToString("")
        return "NOVA-${chars.substring(0, 4)}-${chars.substring(4, 8)}"
    }

    fun signOut() {
        auth.signOut()
    }
}
