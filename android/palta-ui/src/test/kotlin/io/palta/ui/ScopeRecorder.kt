package io.palta.ui

import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.RecomposeScope
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.tooling.CompositionObserver
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.runtime.tooling.CompositionRegistrationObserver
import androidx.compose.runtime.tooling.ObservableComposition
import androidx.compose.runtime.tooling.observe

/** Records scope entries and invalidations reported by the composition observer. */
@OptIn(ExperimentalComposeRuntimeApi::class)
internal class ScopeRecorder : CompositionObserver {
    private var lastEntered: RecomposeScope? = null
    private var recording = false
    private var steady = false
    private val leafScopes = HashSet<RecomposeScope>()
    private val entries = HashMap<RecomposeScope, Int>()
    private val invalidations = HashMap<RecomposeScope, Int>()

    /**
     * When true, [endLeaves] keeps recording until [settle], so scopes composed later in the same
     * frames, such as lazy list items composed during layout, are leaf scopes too.
     */
    var recordUntilSettled = false

    var eventCount = 0
        private set

    val leafScopeCount get() = leafScopes.size
    val leafEntries get() = entries.values.sum()
    val leafInvalidations get() = invalidations.values.sum()

    /** The scope whose body is running now, valid only as the first statement of a restartable composable. */
    fun currentScope(): RecomposeScope? = lastEntered

    /** Called first in the content lambda: every scope entered from here until [endLeaves] is a leaf scope. */
    fun beginLeaves() {
        if (!steady) recording = true
    }

    fun endLeaves() {
        if (!recordUntilSettled) recording = false
    }

    /** Called first in a restartable composable the test itself reads state in. */
    fun excludeCurrent() {
        lastEntered?.let(leafScopes::remove)
    }

    /** After this, entries and invalidations of leaf scopes are counted. */
    fun settle() {
        recording = false
        steady = true
    }

    /** Drops the counts gathered so far, keeping the recorded leaf scopes. */
    fun resetCounts() {
        entries.clear()
        invalidations.clear()
    }

    fun entriesOf(scope: RecomposeScope) = entries[scope] ?: 0
    fun invalidationsOf(scope: RecomposeScope) = invalidations[scope] ?: 0

    override fun onBeginComposition(composition: ObservableComposition) {
        eventCount++
    }

    override fun onScopeEnter(scope: RecomposeScope) {
        eventCount++
        lastEntered = scope
        if (recording) leafScopes += scope
        if (steady && scope in leafScopes) entries.merge(scope, 1, Int::plus)
    }

    override fun onReadInScope(scope: RecomposeScope, value: Any) = Unit

    override fun onScopeExit(scope: RecomposeScope) = Unit

    override fun onEndComposition(composition: ObservableComposition) = Unit

    override fun onScopeInvalidated(scope: RecomposeScope, value: Any?) {
        if (steady && scope in leafScopes) invalidations.merge(scope, 1, Int::plus)
    }

    override fun onScopeDisposed(scope: RecomposeScope) = Unit
}

/**
 * Sets [recorder] on every composition the running recomposers register from now on, subcompositions
 * included. The returned list grows as compositions register; dispose every handle in it when done.
 */
@OptIn(ExperimentalComposeRuntimeApi::class)
internal fun observeCompositions(recorder: ScopeRecorder): List<CompositionObserverHandle> {
    val handles = mutableListOf<CompositionObserverHandle>()
    val registration = object : CompositionRegistrationObserver {
        override fun onCompositionRegistered(composition: ObservableComposition) {
            handles += composition.setObserver(recorder)
        }

        override fun onCompositionUnregistered(composition: ObservableComposition) = Unit
    }
    for (recomposer in Recomposer.runningRecomposers.value) {
        recomposer.observe(registration)?.let(handles::add)
    }
    check(handles.isNotEmpty()) { "no running recomposer to observe" }
    return handles
}
