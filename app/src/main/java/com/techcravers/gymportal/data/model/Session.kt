package com.techcravers.gymportal.data.model

data class Session(
    val id: Int,
    val date: String,
    val exercises: List<Exercise>
)

