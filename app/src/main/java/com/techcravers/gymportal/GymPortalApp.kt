package com.techcravers.gymportal

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.techcravers.gymportal.ui.screens.dashboard.DashboardScreen
import com.techcravers.gymportal.ui.screens.history.HistoryScreen
import com.techcravers.gymportal.ui.screens.sessions.SessionsScreen
import com.techcravers.gymportal.ui.theme.GymPortalTheme
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.FitnessCenter
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.History
import androidx.compose.ui.graphics.vector.ImageVector
import com.techcravers.gymportal.ui.screens.sessions.SessionDetailScreen

@Composable
fun GymPortalApp() {
    val navController = rememberNavController()

    GymPortalTheme {
        Scaffold(
            modifier = Modifier.fillMaxSize(),
            bottomBar = { GymPortalBottomBar(navController) }
        ) { innerPadding ->
            NavHost(
                navController = navController,
                startDestination = "dashboard",
                modifier = Modifier.padding(innerPadding)
            ) {
                composable("dashboard") { DashboardScreen() }
                composable("sessions") { SessionsScreen(navController) }
                composable("history") { HistoryScreen() }
                composable("sessionDetail/{sessionName}") { backStackEntry ->
                    val sessionName = backStackEntry.arguments?.getString("sessionName") ?: "Unknown"
                    SessionDetailScreen(navController, sessionName)
                }
            }

        }
    }
}

@Composable
fun GymPortalBottomBar(navController: NavHostController) {
    val items = listOf(
        BottomNavItem("dashboard", "Dashboard", Icons.Filled.Home),
        BottomNavItem("sessions", "Sessions", Icons.Filled.FitnessCenter),
        BottomNavItem("history", "History", Icons.Filled.History)
    )

    NavigationBar {
        val currentBackStack by navController.currentBackStackEntryAsState()
        val currentDestination = currentBackStack?.destination?.route

        items.forEach { item ->
            NavigationBarItem(
                selected = currentDestination == item.route,
                onClick = { navController.navigate(item.route) },
                icon = { Icon(item.icon, contentDescription = item.label) },
                label = { Text(item.label) }
            )
        }
    }
}

data class BottomNavItem(
    val route: String,
    val label: String,
    val icon: ImageVector
)
