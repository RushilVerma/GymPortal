package com.techcravers.gymportal.data.local

import androidx.room.Database
import androidx.room.RoomDatabase
import com.techcravers.gymportal.data.model.Exercise

@Database(entities = [Exercise::class], version = 1)
abstract class AppDatabase : RoomDatabase() {
    abstract fun exerciseDao(): ExerciseDao
}

