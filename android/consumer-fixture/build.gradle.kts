plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "io.palta.ui.consumer"
    compileSdk = 37
    compileSdkMinor = 1

    defaultConfig {
        applicationId = "io.palta.ui.consumer"
        minSdk = 31
        targetSdk = 37
    }

    buildFeatures { compose = true }
}

dependencies {
    implementation("io.palta.ui:palta-ui")
    implementation(libs.androidx.activity.compose)
}

apply(from = file("../gradle/verify-no-material.gradle.kts"))
