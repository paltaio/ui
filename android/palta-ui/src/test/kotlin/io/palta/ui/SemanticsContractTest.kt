package io.palta.ui

import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [31, 33, 34, 37])
class SemanticsContractTest {
    @get:Rule val compose = createComposeRule()

    @Test
    fun findsButtonWithBundledFontByDescription() {
        compose.setContent {
            val font = LocalResources.current.getFont(R.font.mona_sans)
            BasicText(
                text = "Palta",
                modifier = Modifier.semantics {
                    role = Role.Button
                    contentDescription = "Palta"
                },
                style = TextStyle(fontFamily = FontFamily(font)),
            )
        }
        compose.onNodeWithContentDescription("Palta")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button))
    }
}
