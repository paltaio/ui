import com.android.build.api.artifact.SingleArtifact

plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.roborazzi)
}

group = "io.palta.ui"

android {
    namespace = "io.palta.ui"
    compileSdk = 37
    compileSdkMinor = 1
    defaultConfig { minSdk = 31 }
    buildFeatures { compose = true }
    testOptions.unitTests.isIncludeAndroidResources = true
}

dependencies {
    api(platform(libs.androidx.compose.bom))
    api(libs.androidx.compose.runtime)
    api(libs.androidx.compose.ui)
    api(libs.androidx.compose.ui.graphics)
    api(libs.androidx.compose.foundation)
    api(libs.androidx.compose.animation)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.navigationevent.compose)
    implementation(libs.androidx.core.ktx)

    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(libs.roborazzi)
    testImplementation(libs.roborazzi.compose)
    testImplementation(libs.roborazzi.junit.rule)
    testImplementation(libs.kotlin.metadata.jvm)
    testImplementation(libs.androidx.compose.ui.test.junit4)
    testImplementation(libs.androidx.compose.ui.test.manifest)
}

roborazzi {
    outputDir.set(layout.projectDirectory.dir("src/test/screenshots"))
}

tasks.withType<Test>().configureEach {
    maxHeapSize = "2g"
    jvmArgs(
        "--add-opens=java.base/jdk.internal.access=ALL-UNNAMED",
        "--add-opens=java.base/jdk.internal.misc=ALL-UNNAMED",
    )
    val mainClasses = files(tasks.named("bundleLibRuntimeToJarDebug"))
    val baseline = layout.projectDirectory.file("api/palta-ui.api").asFile
    inputs.files(mainClasses, baseline)
    systemProperty("robolectric.alwaysIncludeVariantMarkersInTestName", "true")
    systemProperty("apiBaseline", baseline)
    systemProperty("updateApi", providers.systemProperty("updateApi").getOrElse("false"))
    doFirst { systemProperty("mainClasses", mainClasses.asPath) }
}

androidComponents.onVariants(androidComponents.selector().withBuildType("release")) { variant ->
    val aar = variant.artifacts.get(SingleArtifact.AAR)
    tasks.register("verifyLibraryBudgets") {
        group = "verification"
        inputs.file(aar)
        doLast {
            val size = aar.get().asFile.length()
            logger.lifecycle("Release AAR: $size bytes")
            val limit = 1_200_000L
            check(size <= limit) { "Release AAR exceeds $limit bytes ($size bytes)" }
        }
    }
}
