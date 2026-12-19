plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.android.library) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.roborazzi) apply false
}

tasks.register("verifyNoMaterial") {
    group = "verification"
    dependsOn(":palta-ui:verifyNoMaterial", ":gallery:verifyNoMaterial")
}

subprojects {
    plugins.withId("com.android.base") {
        apply(from = rootProject.file("gradle/verify-no-material.gradle.kts"))
    }
}
