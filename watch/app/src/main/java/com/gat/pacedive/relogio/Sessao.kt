package com.gat.pacedive.relogio

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys

// A sessão do relógio: o token que o pareamento deu, guardado CRIPTOGRAFADO
// (chave no cofre do Android — Keystore). O relógio não tem senha: ele só
// existe na conta enquanto este token valer.
class Sessao(context: Context) {
    private val prefs: SharedPreferences = EncryptedSharedPreferences.create(
        "sessao",
        MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC),
        context,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    var token: String?
        get() = prefs.getString("token", null)
        set(v) = prefs.edit().apply { if (v == null) remove("token") else putString("token", v) }.apply()

    var nome: String?
        get() = prefs.getString("nome", null)
        set(v) = prefs.edit().apply { if (v == null) remove("nome") else putString("nome", v) }.apply()

    /** Valores do Financeiro começam escondidos: o pulso fica à vista dos outros. */
    var valoresVisiveis: Boolean
        get() = prefs.getBoolean("valoresVisiveis", false)
        set(v) = prefs.edit().putBoolean("valoresVisiveis", v).apply()

    fun sair() {
        token = null
        nome = null
    }
}
