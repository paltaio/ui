plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "io.palta.ui.gallery"
    compileSdk = 37
    compileSdkMinor = 1

    defaultConfig {
        applicationId = "io.palta.ui.gallery"
        minSdk = 31
        targetSdk = 37
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildFeatures { compose = true }
    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("debug")
            isDebuggable = false
        }
    }
}

dependencies {
    implementation(project(":palta-ui"))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.animation)

    androidTestImplementation(libs.junit)
    androidTestImplementation(libs.test.runner)
    androidTestImplementation(libs.test.ext.junit)
    androidTestImplementation(libs.uiautomator)
}
