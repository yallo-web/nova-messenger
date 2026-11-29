package com.nova.messenger.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.nova.messenger.ui.screens.*

@Composable
fun NovaNavHost(
    isSignedIn: Boolean,
    novaId: String,
    isScreenSharing: Boolean,
    onGoogleSignIn: () -> Unit,
    onPickFile: (String) -> Unit,
    onRequestScreenShare: () -> Unit,
    onStopScreenShare: () -> Unit,
    onLogout: () -> Unit
) {
    val navController = rememberNavController()
    var currentTab by remember { mutableStateOf("chats") }

    if (!isSignedIn) {
        LoginScreen(onGoogleClick = onGoogleSignIn, isLoading = false)
        return
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                val tabs = listOf(
                    Triple("chats", "Чаты", Icons.Default.Chat),
                    Triple("contacts", "Контакты", Icons.Default.People),
                    Triple("calls", "Звонки", Icons.Default.Call),
                    Triple("groups", "Группы", Icons.Default.Group),
                    Triple("settings", "Настройки", Icons.Default.Settings)
                )
                tabs.forEach { (route, label, icon) ->
                    NavigationBarItem(
                        selected = currentTab == route,
                        onClick = {
                            currentTab = route
                            navController.navigate(route) { launchSingleTop = true }
                        },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label) }
                    )
                }
            }
        }
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = "chats",
            modifier = Modifier.padding(padding)
        ) {
            composable("chats") {
                ChatsScreen(
                    onOpenChat = { cid -> navController.navigate("chat/$cid") },
                    onOpenQr = { navController.navigate("qr") }
                )
            }
            composable("chat/{chatId}") { backStack ->
                val cid = backStack.arguments?.getString("chatId") ?: "chat_alina"
                ChatScreen(
                    chatId = cid,
                    onBack = { navController.popBackStack() },
                    onStartCall = { navController.navigate("call") },
                    onPickFile = { onPickFile(cid) }
                )
            }
            composable("contacts") { ContactsScreen(onOpenQr = { navController.navigate("qr") }) }
            composable("calls") { CallsScreen(onStartVideoCall = { navController.navigate("call") }) }
            composable("groups") { GroupsScreen() }
            composable("settings") { SettingsScreen(novaId = novaId, onLogout = onLogout) }
            composable("qr") { QRScreen(novaId = novaId, onBack = { navController.popBackStack() }) }
            composable("call") {
                VideoCallScreen(
                    isScreenSharing = isScreenSharing,
                    onRequestScreenShare = onRequestScreenShare,
                    onStopScreenShare = onStopScreenShare,
                    onEndCall = { navController.popBackStack() }
                )
            }
        }
    }
}
