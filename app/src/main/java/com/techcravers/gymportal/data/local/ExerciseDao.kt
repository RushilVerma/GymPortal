package com.techcravers.gymportal.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import com.techcravers.gymportal.data.model.Exercise

@Dao
interface ExerciseDao {
    @Query("SELECT * FROM exercise")
    suspend fun getAllExercises(): List<Exercise>

    @Insert
    suspend fun insertExercise(exercise: Exercise)
}

