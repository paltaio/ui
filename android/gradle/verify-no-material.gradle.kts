import com.android.build.api.variant.AndroidComponentsExtension
import org.gradle.api.artifacts.component.ComponentIdentifier
import org.gradle.api.artifacts.component.ModuleComponentIdentifier
import org.gradle.api.artifacts.result.ResolvedComponentResult
import org.gradle.api.artifacts.result.ResolvedDependencyResult
import org.gradle.api.artifacts.result.UnresolvedDependencyResult

buildscript {
    dependencies {
        classpath(files(rootProject.buildscript.configurations.getByName("classpath")))
    }
}

val androidComponents = extensions.getByType(AndroidComponentsExtension::class.java)
val verifyNoMaterial = tasks.register("verifyNoMaterial") {
    group = "verification"
    val sources = fileTree("src") { include("**/*.kt") }
    inputs.files(sources)
    doLast {
        val dot = Regex("""\s*\.\s*""")
        val banned = Regex(
            """(?:^|;)\s*import\s+(?:androidx\.compose\.material3?|com\.google\.android\.material|androidx\.appcompat|androidx\.compose\.ui\.draw\.(?:shadow|\*))(?:[.\s;/]|$)"""
        )
        sources.forEach { file ->
            file.forEachLine { line ->
                check(!banned.containsMatchIn(line.replace("`", "").replace(dot, "."))) {
                    "Forbidden import in $file: ${line.trim()}"
                }
            }
        }
    }
}

androidComponents.onVariants { variant ->
    for (classpath in listOf(variant.compileConfiguration, variant.runtimeConfiguration)) {
        val modules = classpath.incoming.resolutionResult.rootComponent.map { root ->
            val visited = mutableSetOf<ComponentIdentifier>()
            fun visit(component: ResolvedComponentResult) {
                if (!visited.add(component.id)) return
                component.dependencies.forEach { dependency ->
                    when (dependency) {
                        is ResolvedDependencyResult -> visit(dependency.selected)
                        is UnresolvedDependencyResult -> throw dependency.failure
                    }
                }
            }
            visit(root)
            visited.filterIsInstance<ModuleComponentIdentifier>()
                .map { "${it.group}:${it.module}" }.sorted()
        }
        val name = classpath.name
        verifyNoMaterial.configure {
            inputs.property(name, modules)
            doLast {
                val banned = modules.get().filter {
                    it.startsWith("androidx.compose.material:") ||
                        it.startsWith("androidx.compose.material3:") ||
                        it.startsWith("com.google.android.material:") ||
                        it.startsWith("androidx.appcompat:") ||
                        it.startsWith("androidx.compose.ui:ui-tooling")
                }
                check(banned.isEmpty()) { "Forbidden dependencies in $name: $banned" }
            }
        }
    }
}
