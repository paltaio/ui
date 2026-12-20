package io.palta.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import io.palta.ui.components.Badge
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val RowTag = "merged-row"

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class SemanticsContractTest {
    @get:Rule val compose = createComposeRule()

    @Test
    fun badgeIsPlainTextThatJoinsAMergingRow() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Badge("Signed")
                    Row(Modifier.testTag(RowTag).semantics(mergeDescendants = true) {}) {
                        BasicText("living-room-tv")
                        Badge("Update", tone = PaltaTone.Info)
                    }
                }
            }
        }
        compose.onAllNodes(
            SemanticsMatcher.keyIsDefined(SemanticsProperties.Focused) or
                SemanticsMatcher.keyIsDefined(SemanticsProperties.Role),
            useUnmergedTree = true,
        ).assertCountEquals(0)
        compose.onNodeWithTag(RowTag).assertTextEquals("living-room-tv", "Update")
    }

    @Test
    fun statusBadgeAddsOnlyItsLabelToAMergingRow() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(RowTag).semantics(mergeDescendants = true) {}) {
                    StatusBadge("Connecting", StatusBadgeState.Starting)
                }
            }
        }
        compose.mainClock.advanceTimeByFrame()
        compose.onNodeWithTag(RowTag)
            .assertTextEquals("Connecting")
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ContentDescription))
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ProgressBarRangeInfo))
    }
}
