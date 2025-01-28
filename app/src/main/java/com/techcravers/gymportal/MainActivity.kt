package com.techcravers.gymportal

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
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