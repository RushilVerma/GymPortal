package com.techcravers.gymportal.ui.screens.sessions

import androidx.compose.foundation.layout.*
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController

@Composable
fun SessionDetailScreen(navController: NavController, sessionName: String) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "Exercises for $sessionName",
            style = androidx.compose.material3.MaterialTheme.typography.titleMedium
        )

        // Mock list of exercises
        val exercises = listOf("Push-ups", "Pull-ups", "Bench Press", "Deadlift", "Squats")

        exercises.forEach { exercise ->
            Text(text = "- $exercise")
        }

        Spacer(modifier = Modifier.weight(1f))

        Button(
            onClick = { navController.navigate("exerciseScreen") },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Start Session")
        }
    }
}
