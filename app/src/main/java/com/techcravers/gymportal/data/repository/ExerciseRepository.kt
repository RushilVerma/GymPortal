package com.techcravers.gymportal.data.repository

import com.techcravers.gymportal.data.local.ExerciseDao
import com.techcravers.gymportal.data.model.Exercise

class ExerciseRepository(private val dao: ExerciseDao) {
    suspend fun getAllExercises(): List<Exercise> = dao.getAllExercises()
    suspend fun insertExercise(exercise: Exercise) = dao.insertExercise(exercise)
}

