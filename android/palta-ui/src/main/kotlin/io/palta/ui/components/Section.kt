package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.ParentDataModifierNode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens

internal val PlaneShape = SquircleShape(PaltaTokens.radii.plane)

/** The space between a row's sides and its content. */
internal val LocalRowInset = staticCompositionLocalOf { 16.dp }

internal class SectionSlot {
    var inSection by mutableStateOf(false)
    var top by mutableIntStateOf(0)
    var planeSize by mutableStateOf(IntSize.Zero)
    var dividerAbove by mutableStateOf(false)

    // Set by a group of rows that is itself a Section child, so its rows find their place on the plane.
    var parent: SectionSlot? by mutableStateOf(null)
    var offsetInParent: Int by mutableIntStateOf(0)

    val resolvedInSection: Boolean get() = parent?.resolvedInSection ?: inSection
    val resolvedTop: Int get() = parent?.let { it.resolvedTop + offsetInParent } ?: top
    val resolvedPlaneSize: IntSize get() = parent?.resolvedPlaneSize ?: planeSize
    val resolvedDividerAbove: Boolean
        get() = dividerAbove || (offsetInParent == 0 && parent?.resolvedDividerAbove == true)
}

internal fun Modifier.sectionSlot(slot: SectionSlot): Modifier = then(SlotElement(slot))

private data class SlotElement(val slot: SectionSlot) : ModifierNodeElement<SlotNode>() {
    override fun create() = SlotNode(slot)
    override fun update(node: SlotNode) {
        node.slot = slot
    }
}

private class SlotNode(var slot: SectionSlot) : Modifier.Node(), ParentDataModifierNode {
    override fun Density.modifyParentData(parentData: Any?): Any = slot

    override fun onDetach() {
        slot.inSection = false
        slot.dividerAbove = false
        slot.parent = null
    }
}

/**
 * Groups direct [ListRow] and [Slider] children and [RadioGroup] lists on a single plane. Give them no outer padding
 * or offsets. A layout wrapper makes a row, slider or list standalone.
 * Other children occupy the full width and need their own padding inside the corners.
 *
 * @throws IllegalArgumentException if [headerAside] or [actions] is set while [header] is null.
 */
@Composable
fun Section(
    modifier: Modifier = Modifier,
    header: String? = null,
    headerAside: String? = null,
    footer: String? = null,
    actions: (@Composable RowScope.() -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    require(header != null || (headerAside == null && actions == null)) {
        "Section headerAside and actions need a header"
    }
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    Column(modifier.fillMaxWidth().padding(top = 16.dp)) {
        if (header != null) {
            Row(
                Modifier.fillMaxWidth().padding(bottom = 4.dp).heightIn(min = 32.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BasicText(
                    header, Modifier.weight(1f).semantics { heading() },
                    style = type.secondaryStrong.contentAligned(), color = { colors.inkMuted },
                )
                if (headerAside != null) {
                    Row(
                        Modifier.layout { measurable, bounds ->
                            val asideBounds = if (bounds.hasBoundedWidth) {
                                val cap = (bounds.maxWidth / 2 - 8.dp.roundToPx()).coerceAtLeast(0)
                                bounds.copy(maxWidth = cap)
                            } else bounds
                            val child = measurable.measure(asideBounds)
                            layout(child.width, child.height) { child.place(0, 0) }
                        },
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        BasicText(
                            headerAside, Modifier.weight(1f, fill = false),
                            style = type.secondary.contentAligned(), color = { colors.inkMuted },
                            maxLines = 1, overflow = TextOverflow.Ellipsis,
                        )
                        actions?.invoke(this)
                    }
                } else {
                    actions?.invoke(this)
                }
            }
        }
        Layout(
            content = { CompositionLocalProvider(LocalRowInset provides 16.dp, content) },
            modifier = Modifier.squircleSurface(PlaneShape, { colors.group }) { groupShadow }
                .specularRim(PlaneShape),
        ) { children, bounds ->
            val width = if (bounds.hasBoundedWidth) bounds.maxWidth else bounds.minWidth
            val rowBounds = Constraints.fixedWidth(width)
            val rows = children.map { it.measure(rowBounds) }
            val plane = IntSize(width, rows.sumOf { it.height })
            layout(width, plane.height) {
                var y = 0
                var previousWasRow = false
                rows.forEachIndexed { index, row ->
                    val slot = children[index].parentData as? SectionSlot
                    if (slot != null) {
                        slot.inSection = true
                        slot.top = y
                        slot.planeSize = plane
                        slot.dividerAbove = previousWasRow
                    }
                    previousWasRow = slot != null
                    row.place(0, y)
                    y += row.height
                }
            }
        }
        if (footer != null) {
            BasicText(
                footer, Modifier.padding(top = 8.dp), style = type.secondary.contentAligned(), color = { colors.inkMuted },
            )
        }
    }
}
