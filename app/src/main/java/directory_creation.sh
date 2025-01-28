#!/bin/bash

# Base directory
BASE_DIR="com/techcravers/gymportal"

# Function to add content to a file
add_content() {
    echo "$2" > $1
    echo "Added content to $1"
}

# Directory and file creation script
DIRECTORIES=(
    "$BASE_DIR/data/model"
    "$BASE_DIR/data/repository"
    "$BASE_DIR/data/local"
    "$BASE_DIR/domain/usecase"
    "$BASE_DIR/ui/theme"
    "$BASE_DIR/ui/components"
    "$BASE_DIR/ui/screens/dashboard"
    "$BASE_DIR/ui/screens/sessions"
    "$BASE_DIR/ui/screens/history"
    "$BASE_DIR/ui/screens/exercise"
    "$BASE_DIR/utils"
)

# Create directories
for dir in "${DIRECTORIES[@]}"; do
    mkdir -p $dir
    echo "Created directory: $dir"
done

# Add content to files
add_content "$BASE_DIR/data/model/Exercise.kt" \
"package com.techcravers.gymportal.data.model

data class Exercise(
    val id: Int,
    val name: String,
    val reps: Int,
    val weight: Int,
    val bodyPart: String
)
"

add_content "$BASE_DIR/data/model/Session.kt" \
"package com.techcravers.gymportal.data.model

data class Session(
    val id: Int,
    val date: String,
    val exercises: List<Exercise>
)
"

add_content "$BASE_DIR/data/repository/ExerciseRepository.kt" \
"package com.techcravers.gymportal.data.repository

import com.techcravers.gymportal.data.local.ExerciseDao
import com.techcravers.gymportal.data.model.Exercise

class ExerciseRepository(private val dao: ExerciseDao) {
    suspend fun getAllExercises(): List<Exercise> = dao.getAllExercises()
    suspend fun insertExercise(exercise: Exercise) = dao.insertExercise(exercise)
}
"

add_content "$BASE_DIR/data/local/AppDatabase.kt" \
"package com.techcravers.gymportal.data.local

import androidx.room.Database
import androidx.room.RoomDatabase
import com.techcravers.gymportal.data.model.Exercise

@Database(entities = [Exercise::class], version = 1)
abstract class AppDatabase : RoomDatabase() {
    abstract fun exerciseDao(): ExerciseDao
}
"

add_content "$BASE_DIR/data/local/ExerciseDao.kt" \
"package com.techcravers.gymportal.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import com.techcravers.gymportal.data.model.Exercise

@Dao
interface ExerciseDao {
    @Query(\"SELECT * FROM exercise\")
    suspend fun getAllExercises(): List<Exercise>

    @Insert
    suspend fun insertExercise(exercise: Exercise)
}
"

add_content "$BASE_DIR/domain/usecase/GetExercisesUseCase.kt" \
"package com.techcravers.gymportal.domain.usecase

import com.techcravers.gymportal.data.repository.ExerciseRepository
import com.techcravers.gymportal.data.model.Exercise

class GetExercisesUseCase(private val repository: ExerciseRepository) {
    suspend operator fun invoke(): List<Exercise> = repository.getAllExercises()
}
"

add_content "$BASE_DIR/ui/theme/Theme.kt" \
"package com.techcravers.gymportal.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable

@Composable
fun GymPortalTheme(content: @Composable () -> Unit) {
    MaterialTheme(content = content)
}
"

add_content "$BASE_DIR/ui/components/BottomNavigationBar.kt" \
"package com.techcravers.gymportal.ui.components

import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.navigation.NavController

@Composable
fun BottomNavigationBar(navController: NavController) {
    NavigationBar {
        // Add navigation items here
    }
}
"

add_content "$BASE_DIR/ui/screens/dashboard/DashboardScreen.kt" \
"package com.techcravers.gymportal.ui.screens.dashboard

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

@Composable
fun DashboardScreen() {
    Text(text = \"Welcome to the Dashboard!\")
}
"

add_content "$BASE_DIR/ui/screens/sessions/SessionsScreen.kt" \
"package com.techcravers.gymportal.ui.screens.sessions

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

@Composable
fun SessionsScreen() {
    Text(text = \"Select a Session\")
}
"

add_content "$BASE_DIR/ui/screens/history/HistoryScreen.kt" \
"package com.techcravers.gymportal.ui.screens.history

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

@Composable
fun HistoryScreen() {
    Text(text = \"Workout History\")
}
"

add_content "$BASE_DIR/utils/Constants.kt" \
"package com.techcravers.gymportal.utils

object Constants {
    const val DATABASE_NAME = \"gymportal_db\"
}
"

add_content "$BASE_DIR/MainActivity.kt" \
"package com.techcravers.gymportal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.techcravers.gymportal.ui.components.BottomNavigationBar
import com.techcravers.gymportal.ui.theme.GymPortalTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            GymPortalTheme {
                GymPortalApp()
            }
        }
    }
}

@Composable
fun GymPortalApp() {
    Scaffold(
        modifier = Modifier.fillMaxSize(),
        bottomBar = {
            BottomNavigationBar(/* Pass NavController */)
        }
    ) {
        // Add Navigation Host here
    }
}
"

echo "All files have been created and populated successfully!"
