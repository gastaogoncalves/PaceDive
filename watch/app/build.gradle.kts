import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Assinatura: a MESMA chave do app do celular (mobile/credentials), se ela
// estiver no PC. As senhas vêm de watch/local.properties (fora do git):
//   chave.senha=...    chave.aliasSenha=...
// Sem elas, o release sai com a chave de depuração — instala igual no relógio.
val local = Properties().apply {
    val arquivo = rootProject.file("local.properties")
    if (arquivo.exists()) arquivo.inputStream().use { load(it) }
}
val chave = rootProject.file("../mobile/credentials/pacedive-release.keystore")
val temChave = chave.exists() && local.getProperty("chave.senha") != null

android {
    namespace = "com.gat.pacedive.relogio"
    compileSdk = 35

    defaultConfig {
        // Mesmo pacote do app do celular: é o "mesmo app", em outro aparelho.
        applicationId = "com.gat.pacedive"
        minSdk = 30 // Wear OS 3 — o Galaxy Watch 6 está bem acima disso
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        // Endereço público da API (não é segredo). O relógio não usa a chave
        // do app: ele entra com a sessão restrita que o pareamento dá.
        buildConfigField("String", "API_URL", "\"https://rotina-api-gats-projects-889c39d0.vercel.app\"")
    }

    signingConfigs {
        if (temChave) {
            create("pacedive") {
                storeFile = chave
                storePassword = local.getProperty("chave.senha")
                keyAlias = local.getProperty("chave.alias") ?: "pacedive"
                keyPassword = local.getProperty("chave.aliasSenha") ?: local.getProperty("chave.senha")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (temChave) signingConfigs.getByName("pacedive") else signingConfigs.getByName("debug")
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.wear.compose:compose-material:1.4.0")
    implementation("androidx.wear.compose:compose-foundation:1.4.0")
    implementation("androidx.wear.compose:compose-navigation:1.4.0")
    implementation("androidx.compose.material:material-icons-extended:1.7.5")
    implementation("androidx.security:security-crypto:1.0.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    // As animações dos exercícios (os mesmos GIFs do celular).
    implementation("io.coil-kt.coil3:coil-compose:3.0.4")
    implementation("io.coil-kt.coil3:coil-gif:3.0.4")
    implementation("io.coil-kt.coil3:coil-network-okhttp:3.0.4")
}
