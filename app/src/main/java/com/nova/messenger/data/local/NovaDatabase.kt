package com.nova.messenger.data.local

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

val Context.novaDataStore by preferencesDataStore(name = "nova_settings")

object NovaPrefsKeys {
    val THEME = stringPreferencesKey("theme_mode")
    val LANGUAGE = stringPreferencesKey("language_code")
    val HIDE_ONLINE = booleanPreferencesKey("hide_online")
}

@Entity(tableName = "cached_messages")
data class CachedMessageEntity(
    @PrimaryKey val messageId: String,
    val chatId: String,
    val senderId: String,
    val senderName: String,
    val type: String,
    val text: String,
    val fileName: String? = null,
    val fileSize: Long = 0L,
    val fileSha256: String? = null,
    val fileUrl: String? = null,
    val status: String = "sent",
    val pendingSync: Boolean = false,
    val createdAtMs: Long
)

@Dao
interface NovaMessageDao {
    @Query("SELECT * FROM cached_messages WHERE chatId = :chatId ORDER BY createdAtMs ASC")
    fun observeMessages(chatId: String): Flow<List<CachedMessageEntity>>

    @Query("SELECT * FROM cached_messages WHERE pendingSync = 1 ORDER BY createdAtMs ASC")
    suspend fun getPendingOutbox(): List<CachedMessageEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<CachedMessageEntity>)

    @Query("UPDATE cached_messages SET pendingSync = 0, status = :status WHERE messageId = :messageId")
    suspend fun markSynced(messageId: String, status: String = "sent")
}

@Database(entities = [CachedMessageEntity::class], version = 1, exportSchema = false)
abstract class NovaDatabase : RoomDatabase() {
    abstract fun messageDao(): NovaMessageDao

    companion object {
        @Volatile private var INSTANCE: NovaDatabase? = null

        fun getInstance(context: Context): NovaDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    NovaDatabase::class.java,
                    "nova_messenger.db"
                ).build().also { INSTANCE = it }
            }
    }
}

class UserPreferencesRepository(private val context: Context) {
    val themeFlow: Flow<String> = context.novaDataStore.data.map { it[NovaPrefsKeys.THEME] ?: "dark" }
    val languageFlow: Flow<String> = context.novaDataStore.data.map { it[NovaPrefsKeys.LANGUAGE] ?: "ru" }

    suspend fun setTheme(theme: String) {
        context.novaDataStore.edit { it[NovaPrefsKeys.THEME] = theme }
    }

    suspend fun setLanguage(lang: String) {
        context.novaDataStore.edit { it[NovaPrefsKeys.LANGUAGE] = lang }
    }
}
