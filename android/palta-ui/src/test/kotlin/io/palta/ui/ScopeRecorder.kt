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
    private var side = false
    private val leafScopes = HashSet<RecomposeScope>()
    private val sideScopes = HashSet<RecomposeScope>()
    private val entries = HashMap<RecomposeScope, Int>()
    private val invalidations = HashMap<RecomposeScope, Int>()
    private val sideEntries = HashMap<RecomposeScope, Int>()

    /**
     * When true, [endLeaves] keeps recording until [settle], so scopes composed later in the same
     * frames, such as lazy list items composed during layout, are leaf scopes too.
     */
    var recordUntilSettled = false

    var eventCount = 0
        private set

    val leafScopeCount get() = leafScopes.size
    val sideScopeCount get() = sideScopes.size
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

    /**
     * Scopes entered from here until [endSide] belong to a subtree that may recompose: they are kept
     * out of the leaf counts and counted on their own, see [mostSideEntries].
     */
    fun beginSide() {
        if (!steady) side = true
    }

    fun endSide() {
        if (!steady) side = false
    }

    /** The most times any one side scope was entered since [settle] or [resetCounts]. */
    val mostSideEntries get() = sideEntries.values.maxOrNull() ?: 0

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
        sideEntries.clear()
    }

    fun entriesOf(scope: RecomposeScope) = entries[scope] ?: 0
    fun invalidationsOf(scope: RecomposeScope) = invalidations[scope] ?: 0

    override fun onBeginComposition(composition: ObservableComposition) {
        eventCount++
    }

    override fun onScopeEnter(scope: RecomposeScope) {
        eventCount++
        lastEntered = scope
        if (recording) {
            if (side) sideScopes += scope else leafScopes += scope
        }
        if (steady && scope in leafScopes) entries.merge(scope, 1, Int::plus)
        if (steady && scope in sideScopes) sideEntries.merge(scope, 1, Int::plus)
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
