package io.palta.ui

import java.io.File
import java.util.jar.JarFile
import kotlin.metadata.*
import kotlin.metadata.jvm.KotlinClassMetadata
import kotlin.metadata.jvm.annotations
import org.junit.Assert.assertEquals
import org.junit.Test

class PublicApiSurfaceTest {
    @Test
    fun publicApiMatchesBaseline() {
        val classes = mutableMapOf<String, KmClass>()
        val declarations = mutableListOf<String>()
        val paths = checkNotNull(System.getProperty("mainClasses")).split(File.pathSeparator)
        for (name in paths.flatMap { classNames(File(it)) }.distinct()) {
            val type = Class.forName(name, false, javaClass.classLoader)
            if (type.isSynthetic || type.isLocalClass || type.isAnonymousClass) continue
            val metadata = type.getAnnotation(Metadata::class.java) ?: continue
            val scope = Scope(metadata.packageName.ifEmpty { type.packageName })
            when (val parsed = KotlinClassMetadata.readStrict(metadata)) {
                is KotlinClassMetadata.Class -> classes[parsed.kmClass.name] = parsed.kmClass
                is KotlinClassMetadata.FileFacade -> declarations += scope.members(parsed.kmPackage)
                is KotlinClassMetadata.MultiFileClassPart -> declarations += scope.members(parsed.kmPackage)
                else -> Unit
            }
        }

        fun scopeFor(type: KmClass): Scope? {
            val parent = type.name.substringBeforeLast('.', "")
            val outer = if (parent.isEmpty()) Scope("") else scopeFor(classes.getValue(parent)) ?: return null
            if (!outer.exposes(type.visibility)) return null
            return Scope(
                type.name.replace('/', '.'),
                outer.parameters + type.typeParameters,
                type.modality != Modality.FINAL,
            )
        }
        for (type in classes.values) {
            val scope = scopeFor(type) ?: continue
            declarations += scope.describe(type)
        }
        val actual = declarations.sorted().joinToString("") { "$it\n" }
        val baseline = File(checkNotNull(System.getProperty("apiBaseline")))
        if (java.lang.Boolean.getBoolean("updateApi")) {
            baseline.writeText(actual)
        } else {
            assertEquals("Public API differs from ${baseline.name}", baseline.readText(), actual)
        }
    }

    private fun classNames(path: File): List<String> {
        val entries = if (path.isDirectory) {
            path.walkTopDown().filter { it.isFile }.map { it.relativeTo(path).invariantSeparatorsPath }.toList()
        } else {
            JarFile(path).use { jar -> jar.entries().asSequence().map { it.name }.toList() }
        }
        return entries.filter { it.endsWith(".class") && !it.startsWith("META-INF/") }
            .map { it.removeSuffix(".class").replace('/', '.') }
            .filterNot {
                val name = it.substringAfterLast('.')
                name == "R" || name.startsWith("R$") || name == "BuildConfig" ||
                    name.startsWith("ComposableSingletons") || name == "module-info"
            }
    }
}

private fun List<KmAnnotation>.isComposable() = any { it.className == "androidx/compose/runtime/Composable" }

private class Scope(
    private val owner: String,
    val parameters: List<KmTypeParameter> = emptyList(),
    private val inheritable: Boolean = false,
) {
    fun exposes(visibility: Visibility) =
        visibility == Visibility.PUBLIC || (inheritable && visibility == Visibility.PROTECTED)

    fun describe(type: KmClass): String = with(type) {
        buildString {
            append(modifiers(visibility, modality))
            if (isInner) append("inner ")
            if (isData) append("data ")
            if (isValue) append("value ")
            if (isFunInterface) append("fun ")
            append(kind.name.lowercase().replace('_', ' '))
            append(" $owner")
            append(typeParams(typeParameters))
            val parents = supertypes.map { render(it) }.filterNot { it == "kotlin.Any" }
            if (parents.isNotEmpty()) append(parents.joinToString(prefix = " : "))
            append(" {\n")
            for (entry in kmEnumEntries) append("    entry ${entry.name}\n")
            val constructors = type.constructors.filter { exposes(it.visibility) }.map {
                "${it.visibility.name.lowercase()} constructor${arguments(it.valueParameters)}"
            }
            for (line in (constructors + members(type)).sorted()) append("    $line\n")
            append("}")
        }
    }

    fun members(container: KmDeclarationContainer): List<String> = buildList {
        val prefix = if (container is KmPackage && owner.isNotEmpty()) "$owner: " else ""
        for (fn in container.functions) {
            if (!exposes(fn.visibility) || fn.kind == MemberKind.FAKE_OVERRIDE) continue
            val scope = Scope(owner, parameters + fn.typeParameters)
            add(with(fn) {
                buildString {
                    append(prefix)
                    append(modifiers(visibility, modality))
                    if (annotations.isComposable()) append("@Composable ")
                    if (isSuspend) append("suspend ")
                    if (isInline) append("inline ")
                    if (isInfix) append("infix ")
                    if (isOperator) append("operator ")
                    if (isExternal) append("external ")
                    if (isTailrec) append("tailrec ")
                    append("fun ")
                    append(scope.callable(typeParameters, receiverParameterType, name))
                    append(scope.arguments(valueParameters))
                    append(": ${scope.render(returnType)}")
                }
            })
        }
        for (prop in container.properties) {
            if (!exposes(prop.visibility) || prop.kind == MemberKind.FAKE_OVERRIDE) continue
            val scope = Scope(owner, parameters + prop.typeParameters)
            add(with(prop) {
                buildString {
                    append(prefix)
                    append(modifiers(visibility, modality))
                    if (isConst) append("const ")
                    if (isLateinit) append("lateinit ")
                    if (isExternal) append("external ")
                    append(if (isVar) "var " else "val ")
                    append(scope.callable(typeParameters, receiverParameterType, name))
                    append(": ${scope.render(returnType)}")
                    append(accessor("get", getter))
                    setter?.let { append(accessor("set", it)) }
                }
            })
        }
        for (alias in container.typeAliases.filter { exposes(it.visibility) }) {
            val scope = Scope(owner, parameters + alias.typeParameters)
            val name = alias.name + scope.typeParams(alias.typeParameters)
            add("${prefix}public typealias $name = ${scope.render(alias.underlyingType)}")
        }
    }

    private fun accessor(name: String, accessor: KmPropertyAccessorAttributes) = buildString {
        append(" ${accessor.visibility.name.lowercase()} ")
        if (accessor.isInline) append("inline ")
        if (accessor.annotations.isComposable()) append("@Composable ")
        append(name)
    }

    private fun modifiers(visibility: Visibility, modality: Modality) =
        visibility.name.lowercase() + " " + if (modality == Modality.FINAL) "" else "${modality.name.lowercase()} "

    private fun callable(params: List<KmTypeParameter>, receiver: KmType?, name: String) =
        (if (params.isEmpty()) "" else typeParams(params) + " ") +
            (if (receiver == null) "" else render(receiver) + ".") + name

    private fun typeParams(params: List<KmTypeParameter>): String {
        if (params.isEmpty()) return ""
        return params.joinToString(prefix = "<", postfix = ">") { param ->
            buildString {
                if (param.isReified) append("reified ")
                append(variance(param.variance))
                append(param.name)
                if (param.upperBounds.isNotEmpty()) {
                    append(param.upperBounds.joinToString(" & ", prefix = " : ") { render(it) })
                }
            }
        }
    }

    private fun arguments(params: List<KmValueParameter>) = params.joinToString(prefix = "(", postfix = ")") {
        buildString {
            if (it.isCrossinline) append("crossinline ")
            if (it.isNoinline) append("noinline ")
            if (it.varargElementType != null) append("vararg ")
            append("${it.name}: ${render(it.varargElementType ?: it.type)}")
            if (it.declaresDefaultValue) append(" = ...")
        }
    }

    private fun variance(value: KmVariance?) = when (value) {
        KmVariance.IN -> "in "
        KmVariance.OUT -> "out "
        else -> ""
    }

    private fun render(type: KmType): String = buildString {
        if (type.annotations.isComposable()) append("@Composable ")
        if (type.isSuspend) append("suspend ")
        val name = when (val classifier = type.classifier) {
            is KmClassifier.Class -> classifier.name.replace('/', '.')
            is KmClassifier.TypeAlias -> classifier.name.replace('/', '.')
            is KmClassifier.TypeParameter -> parameters.last { it.id == classifier.id }.name
        }
        val outer = type.outerType
        append(if (outer == null) name else "${render(outer)}.${name.substringAfterLast('.')}")
        if (type.arguments.isNotEmpty()) {
            append(type.arguments.joinToString(prefix = "<", postfix = ">") { projection ->
                projection.type?.let { variance(projection.variance) + render(it) } ?: "*"
            })
        }
        if (type.isNullable) append("?")
        if (type.isDefinitelyNonNull) append(" & kotlin.Any")
    }
}
