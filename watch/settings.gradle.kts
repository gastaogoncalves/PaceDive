// App do PaceDive para o Galaxy Watch (Wear OS).
// Abrir esta pasta (watch/) no Android Studio, ou gerar pelo terminal:
//   ./gradlew assembleRelease   → app/build/outputs/apk/release/
// Instruções completas em watch/LEIA-ME.md.
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "PaceDiveRelogio"
include(":app")
