package com.gat.pacedive.relogio

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val sessao = Sessao(this)
        val api = Api(sessao)
        setContent {
            TemaPaceDive { AppRelogio(sessao, api) }
        }
    }
}
