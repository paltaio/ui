package io.palta.ui.foundation

import androidx.compose.ui.graphics.Path

internal object FoundationDrawStats {
    var pathBuilds = 0
    var maskBuilds = 0
    var pathAllocations = 0
    var pathAllocationObserver: ((Path) -> Unit)? = null
}

internal fun newPath(): Path = Path().also {
    FoundationDrawStats.pathAllocations++
    FoundationDrawStats.pathAllocationObserver?.invoke(it)
}
