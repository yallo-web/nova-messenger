package com.nova.messenger.ui.screens

import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.nova.messenger.services.QRService

private val NovaViolet = Color(0xFF7C3AED)
private val NovaBlue = Color(0xFF2563EB)
private val NovaCyan = Color(0xFF06B6D4)
private val NovaDarkBg = Color(0xFF0A0B10)
private val NovaSurface = Color(0xFF12141E)

@Composable
fun NovaBrandEmblem(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier.size(84.dp)) {
        val corner = size.minDimension * 0.28f
        drawRoundRect(
            brush = Brush.linearGradient(listOf(NovaViolet, NovaBlue, NovaCyan)),
            cornerRadius = CornerRadius(corner, corner)
        )
        val nPath = Path().apply {
            moveTo(size.width * 0.31f, size.height * 0.69f)
            lineTo(size.width * 0.31f, size.height * 0.31f)
            lineTo(size.width * 0.69f, size.height * 0.69f)
            lineTo(size.width * 0.69f, size.height * 0.31f)
        }
        drawPath(
            path = nPath,
            color = Color.White,
            style = Stroke(width = size.minDimension * 0.085f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )
        drawCircle(
            color = Color(0xFF22D3EE),
            radius = size.minDimension * 0.055f,
            center = Offset(size.width * 0.69f, size.height * 0.31f)
        )
    }
}

@Composable
fun LoginScreen(onGoogleClick: () -> Unit, isLoading: Boolean) {
    Column(
        modifier = Modifier.fillMaxSize().background(NovaDarkBg).padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        NovaBrandEmblem()
        Spacer(Modifier.height(20.dp))
        Text("NOVA MESSENGER", style = MaterialTheme.typography.headlineMedium, color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("Чаты · WebRTC звонки · Экран · Файлы до 2 ГБ", color = Color(0xFF94A3B8))
        Spacer(Modifier.height(32.dp))
        Button(
            onClick = onGoogleClick,
            enabled = !isLoading,
            colors = ButtonDefaults.buttonColors(containerColor = NovaViolet),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().height(52.dp)
        ) {
            Text(if (isLoading) "Выполняется вход..." else "Войти через Google")
        }
    }
}

@Composable
fun ChatsScreen(onOpenChat: (String) -> Unit, onOpenQr: () -> Unit) {
    val sampleChats = remember {
        listOf(
            "chat_alina" to "Алина Соколова · Отправила макет видеозвонка",
            "chat_core_group" to "NOVA Core Engineering · TURN настроен",
            "chat_saved" to "Избранное · Личные заметки и файлы"
        )
    }
    Column(modifier = Modifier.fillMaxSize().background(NovaDarkBg)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Чаты", style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
            IconButton(onClick = onOpenQr) {
                Icon(Icons.Default.QrCode, contentDescription = "QR", tint = NovaCyan)
            }
        }
        LazyColumn {
            items(sampleChats) { (id, label) ->
                Row(
                    modifier = Modifier.fillMaxWidth().clickable { onOpenChat(id) }.padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(modifier = Modifier.size(44.dp).clip(CircleShape).background(NovaViolet))
                    Spacer(Modifier.width(12.dp))
                    Text(label, color = Color.White)
                }
            }
        }
    }
}

@Composable
fun ChatScreen(
    chatId: String,
    onBack: () -> Unit,
    onStartCall: () -> Unit,
    onPickFile: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    val messages = remember { mutableStateListOf("Добро пожаловать в защищённый чат $chatId") }

    Column(modifier = Modifier.fillMaxSize().background(NovaDarkBg)) {
        Row(
            modifier = Modifier.fillMaxWidth().background(NovaSurface).padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Назад", tint = Color.White) }
                Text(chatId, color = Color.White, fontWeight = FontWeight.SemiBold)
            }
            IconButton(onClick = onStartCall) { Icon(Icons.Default.Videocam, contentDescription = "Видеозвонок", tint = NovaCyan) }
        }
        LazyColumn(modifier = Modifier.weight(1f).padding(16.dp)) {
            items(messages) { msg ->
                Surface(color = NovaViolet, shape = RoundedCornerShape(16.dp), modifier = Modifier.padding(vertical = 4.dp)) {
                    Text(msg, color = Color.White, modifier = Modifier.padding(12.dp))
                }
            }
        }
        Row(modifier = Modifier.fillMaxWidth().background(NovaSurface).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onPickFile) { Icon(Icons.Default.AttachFile, contentDescription = "Файл до 2 ГБ", tint = Color.White) }
            OutlinedTextField(
                value = draft,
                onValueChange = { draft = it },
                placeholder = { Text("Сообщение...") },
                modifier = Modifier.weight(1f)
            )
            IconButton(onClick = {
                if (draft.isNotBlank()) {
                    messages.add(draft.trim())
                    draft = ""
                }
            }) { Icon(Icons.Default.Send, contentDescription = "Отправить", tint = NovaCyan) }
        }
    }
}

@Composable
fun ContactsScreen(onOpenQr: () -> Unit) {
    Column(modifier = Modifier.fillMaxSize().background(NovaDarkBg).padding(16.dp)) {
        Text("Контакты", style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(12.dp))
        Button(onClick = onOpenQr, colors = ButtonDefaults.buttonColors(containerColor = NovaViolet)) {
            Text("Добавить через QR / NOVA ID")
        }
    }
}

@Composable
fun CallsScreen(onStartVideoCall: () -> Unit) {
    Column(modifier = Modifier.fillMaxSize().background(NovaDarkBg).padding(16.dp)) {
        Text("Звонки WebRTC", style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(12.dp))
        Button(onClick = onStartVideoCall, colors = ButtonDefaults.buttonColors(containerColor = NovaCyan)) {
            Text("Начать видеозвонок и показ экрана")
        }
    }
}

@Composable
fun GroupsScreen() {
    Column(modifier = Modifier.fillMaxSize().background(NovaDarkBg).padding(16.dp)) {
        Text("Группы", style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("Роли: Создатель, Администратор, Модератор, Участник", color = Color(0xFF94A3B8))
    }
}

@Composable
fun SettingsScreen(novaId: String, onLogout: () -> Unit) {
    Column(modifier = Modifier.fillMaxSize().background(NovaDarkBg).padding(16.dp)) {
        Text("Настройки", style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("NOVA ID: $novaId", color = NovaCyan)
        Spacer(Modifier.height(24.dp))
        Button(onClick = onLogout, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48))) {
            Text("Выйти из аккаунта")
        }
    }
}

@Composable
fun QRScreen(novaId: String, onBack: () -> Unit) {
    val bmp: Bitmap = remember(novaId) { QRService.generateQrBitmap("nova://user/$novaId") }
    Column(
        modifier = Modifier.fillMaxSize().background(NovaDarkBg).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text("Мой QR-код", style = MaterialTheme.typography.titleLarge, color = Color.White)
        Spacer(Modifier.height(16.dp))
        Image(bitmap = bmp.asImageBitmap(), contentDescription = "QR код", modifier = Modifier.size(220.dp))
        Spacer(Modifier.height(12.dp))
        Text(novaId, color = NovaCyan, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(24.dp))
        Button(onClick = onBack) { Text("Назад") }
    }
}

@Composable
fun VideoCallScreen(
    isScreenSharing: Boolean,
    onRequestScreenShare: () -> Unit,
    onStopScreenShare: () -> Unit,
    onEndCall: () -> Unit
) {
    Column(
        modifier = Modifier.fillMaxSize().background(Color(0xFF07080D)).padding(24.dp),
        verticalArrangement = Arrangement.SpaceBetween,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("WebRTC Видеозвонок", color = Color.White, style = MaterialTheme.typography.titleLarge)
        Text(
            if (isScreenSharing) "Активна демонстрация экрана (MediaProjection)" else "Защищённое соединение DTLS-SRTP",
            color = if (isScreenSharing) NovaCyan else Color(0xFF94A3B8)
        )
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Button(
                onClick = if (isScreenSharing) onStopScreenShare else onRequestScreenShare,
                colors = ButtonDefaults.buttonColors(containerColor = NovaViolet)
            ) {
                Text(if (isScreenSharing) "Остановить экран" else "Поделиться экраном")
            }
            Button(onClick = onEndCall, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE11D48))) {
                Text("Завершить")
            }
        }
    }
}
