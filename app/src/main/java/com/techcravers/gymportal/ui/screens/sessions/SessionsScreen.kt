package com.techcravers.gymportal.ui.screens.sessions

import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import com.techcravers.gymportal.data.model.SessionType
import com.techcravers.gymportal.R

@Composable
fun SessionsScreen(navController: NavController) {
    val sessions = listOf(
        SessionType("Chest", R.drawable.ic_chest),
        SessionType("Back", R.drawable.ic_back),
        SessionType("Biceps", R.drawable.ic_bisceps),
        SessionType("Triceps", R.drawable.ic_triceps),
        SessionType("Shoulders", R.drawable.ic_shoulder),
        SessionType("Legs", R.drawable.ic_legs),
        SessionType("Pull", R.drawable.ic_pull),
        SessionType("Push", R.drawable.ic_push)
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "Select a Session",
            style = androidx.compose.material3.MaterialTheme.typography.titleMedium
        )

        LazyVerticalGrid(
            columns = GridCells.Adaptive(minSize = 120.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            items(sessions.size) { index ->
                SessionCard(
                    sessionType = sessions[index],
                    onClick = { navController.navigate("sessionDetail/${sessions[index].name}") }
                )
            }
        }
    }
}

@Composable
fun SessionCard(sessionType: SessionType, onClick: () -> Unit) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() },
        shape = RoundedCornerShape(16.dp),
        elevation = CardDefaults.cardElevation(8.dp)
    ) {
        Column(
            modifier = Modifier.padding(8.dp)
        ) {
            Image(
                painter = painterResource(id = sessionType.imageResId),
                contentDescription = sessionType.name,
                modifier = Modifier
                    .height(100.dp)
                    .fillMaxWidth(),
                contentScale = ContentScale.Crop
            )
            Text(
                text = sessionType.name,
                style = androidx.compose.material3.MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.padding(top = 8.dp)
            )
        }
    }
}
