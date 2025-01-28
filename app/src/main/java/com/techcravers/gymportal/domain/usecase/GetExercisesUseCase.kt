package com.techcravers.gymportal.domain.usecase

import com.techcravers.gymportal.data.repository.ExerciseRepository
import com.techcravers.gymportal.data.model.Exercise

class GetExercisesUseCase(private val repository: ExerciseRepository) {
    suspend operator fun invoke(): List<Exercise> = repository.getAllExercises()
}

