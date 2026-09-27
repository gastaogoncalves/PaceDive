plugins {
    kotlin("jvm") version "2.1.0"
}

repositories { mavenCentral() }

// Sem toolchain fixo: usa o Java que houver (21 na nuvem, o do Android Studio no PC).
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
java { targetCompatibility = JavaVersion.VERSION_17; sourceCompatibility = JavaVersion.VERSION_17 }

sourceSets {
    main { kotlin.srcDir("../app/src/main/java/com/gat/pacedive/relogio/logica") }
}

dependencies {
    // No Android o org.json já vem no sistema; aqui entra como biblioteca.
    implementation("org.json:json:20240303")
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
    testLogging { events("passed", "failed"); showStandardStreams = true }
}
