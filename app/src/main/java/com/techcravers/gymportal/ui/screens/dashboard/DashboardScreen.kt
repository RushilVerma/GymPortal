package com.techcravers.gymportal.ui.screens.dashboard

import android.graphics.Color
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.github.mikephil.charting.charts.PieChart
import com.github.mikephil.charting.data.PieData
import com.github.mikephil.charting.data.PieDataSet
import com.github.mikephil.charting.data.PieEntry
import com.github.mikephil.charting.utils.ColorTemplate

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen() {
    val context = LocalContext.current

    Scaffold(
        modifier = Modifier.fillMaxSize(),
        topBar = {
            TopAppBar(
                title = { Text("Dashboard") }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Calorie Count
            Card(
                modifier = Modifier.fillMaxWidth(),
                elevation = CardDefaults.cardElevation(8.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp)
                ) {
                    Text(text = "Calories Burned Today", style = MaterialTheme.typography.titleMedium)
                    Text(text = "1,250 kcal", style = MaterialTheme.typography.headlineLarge)
                }
            }

            // Steps Synced from Watch
            Card(
                modifier = Modifier.fillMaxWidth(),
                elevation = CardDefaults.cardElevation(8.dp)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp)
                ) {
                    Text(text = "Steps Synced Today", style = MaterialTheme.typography.titleMedium)
                    Text(text = "7,543 steps", style = MaterialTheme.typography.headlineLarge)
                }
            }

            // Workout Completion Pie Chart
            Text(text = "Workout Progress", style = MaterialTheme.typography.titleMedium)
            WorkoutPieChart(
                progressData = mapOf(
                    "Completed" to 70f,
                    "Remaining" to 30f
                )
            )
        }
    }
}

@Composable
fun WorkoutPieChart(progressData: Map<String, Float>) {
    val context = LocalContext.current

    AndroidView(
        factory = { PieChart(context) },
        modifier = Modifier
            .fillMaxWidth()
            .height(300.dp)
    ) { pieChart ->
        val entries = progressData.map { PieEntry(it.value, it.key) }
        val dataSet = PieDataSet(entries, "Workout Progress")
        dataSet.colors = ColorTemplate.MATERIAL_COLORS.toList()
        dataSet.valueTextColor = Color.WHITE
        dataSet.valueTextSize = 12f

        val data = PieData(dataSet)
        pieChart.data = data

        pieChart.description.isEnabled = false
        pieChart.isDrawHoleEnabled = true
        pieChart.setHoleColor(Color.TRANSPARENT)
        pieChart.setEntryLabelColor(Color.BLACK)
        pieChart.setUsePercentValues(true)
        pieChart.invalidate() // Refresh chart
    }
}
