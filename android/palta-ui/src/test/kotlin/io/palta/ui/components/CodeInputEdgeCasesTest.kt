package io.palta.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.contextmenu.data.TextContextMenuItem
import androidx.compose.foundation.text.contextmenu.data.TextContextMenuKeys
import androidx.compose.foundation.text.contextmenu.data.TextContextMenuSession
import androidx.compose.foundation.text.contextmenu.provider.LocalTextContextMenuToolbarProvider
import androidx.compose.foundation.text.contextmenu.provider.TextContextMenuDataProvider
import androidx.compose.foundation.text.contextmenu.provider.TextContextMenuProvider
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.hintText
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextInputSelection
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.awaitCancellation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Code = "code"

/** A text toolbar that records what the field asks it to show, and stays open until the field closes it. */
private class RecordingToolbar : TextContextMenuProvider {
    var showing = false
        private set
    private var data: TextContextMenuDataProvider? = null

    override suspend fun showTextContextMenu(dataProvider: TextContextMenuDataProvider) {
        data = dataProvider
        showing = true
        try {
            awaitCancellation()
        } finally {
            showing = false
            data = null
        }
    }

    fun items(): List<TextContextMenuItem> =
        data?.data()?.components.orEmpty().filterIsInstance<TextContextMenuItem>()

    fun click(key: Any) {
        val item = items().first { it.key == key }
        item.onClick(object : TextContextMenuSession {
            override fun close() = Unit
        })
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class CodeInputEdgeCasesTest {
    @get:Rule val compose = createComposeRule()

    private lateinit var state: TextFieldState

    private val node get() = compose.onNodeWithTag(Code)

    @Composable
    private fun CodeField(initial: String) {
        state = rememberTextFieldState(initial)
        CodeInput(state, Modifier.testTag(Code).semantics { hintText = "6-digit code" })
    }

    private fun show(initial: String = "") {
        compose.setContent {
            PaltaTheme { Column(Modifier.padding(24.dp).width(256.dp)) { CodeField(initial) } }
        }
        compose.waitForIdle()
    }

    private fun text() = compose.runOnIdle { state.text.toString() }

    private fun reset(value: String) = compose.runOnIdle { state.setTextAndPlaceCursorAtEnd(value) }

    private fun clip(text: String) {
        val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
        compose.runOnIdle { clipboard.setPrimaryClip(ClipData.newPlainText("code", text)) }
    }

    private fun paste(text: String) {
        clip(text)
        node.requestFocus()
        node.performSemanticsAction(SemanticsActions.PasteText)
        compose.waitForIdle()
    }

    @Test
    fun pastesAndTypingAreSanitizedToTheLength() {
        show()
        paste("4821770000")
        assertEquals("ten digits pasted into an empty field", "482177", text())
        for (raw in listOf("4821 77", "48-21-77", "482177\n")) {
            reset("")
            paste(raw)
            assertEquals("pasted ${raw.trim()}", "482177", text())
        }

        reset("48")
        paste("abc")
        assertEquals("letters pasted into 48", "48", text())
        paste("")
        assertEquals("nothing pasted into 48", "48", text())

        reset("482177")
        node.performTextInput("9")
        compose.waitForIdle()
        assertEquals("a digit typed into a full code", "482177", text())

        reset("482177")
        paste("135790")
        assertEquals("a full code pasted over a full code", "135790", text())
        reset("482177")
        paste("12")
        assertEquals("two digits pasted into a full code", "482177", text())

        reset("")
        paste("\u0664\u0668\u0662\u0661\u0667\u0667")
        assertEquals("Arabic-Indic digits", "482177", text())
        reset("")
        paste("\uFF14\uFF18\uFF12")
        assertEquals("full-width digits", "482", text())

        reset("482")
        node.requestFocus()
        node.performKeyInput { pressKey(Key.Backspace) }
        compose.waitForIdle()
        assertEquals("backspace on 482", "48", text())
        reset("")
        node.performKeyInput { pressKey(Key.Backspace) }
        compose.waitForIdle()
        assertEquals("backspace on an empty field", "", text())
    }

    @Test
    fun aCollapsedCursorIsPinnedToTheEnd() {
        show("482")
        node.requestFocus()
        compose.waitForIdle()
        compose.mainClock.autoAdvance = false
        compose.runOnIdle { state.edit { selection = TextRange(0) } }
        compose.mainClock.advanceTimeByFrame()
        assertEquals("cursor one frame after moving it to the start", TextRange(3), compose.runOnIdle { state.selection })
        compose.mainClock.autoAdvance = true
        node.performTextInput("1")
        compose.waitForIdle()
        assertEquals("typing after the pin", "4821", text())
    }

    // Robolectric on API 31 to 34 builds the platform Magnifier the long press opens without a
    // Surface, and its dismissal throws in Magnifier.destroy, so the long press runs on 37 only.
    @Test
    @Config(sdk = [37])
    fun longPressSelectsARangeThatToolbarPasteReplaces() {
        val toolbar = RecordingToolbar()
        compose.setContent {
            PaltaTheme {
                CompositionLocalProvider(LocalTextContextMenuToolbarProvider provides toolbar) {
                    Column(Modifier.padding(24.dp).width(256.dp)) { CodeField("4821") }
                }
            }
        }
        compose.waitForIdle()
        clip("135790")
        node.performTouchInput { longClick(Offset((18.dp).toPx(), centerY)) }
        compose.mainClock.advanceTimeByFrame()
        compose.waitForIdle()
        assertFalse("selection after a long press on cell 0", compose.runOnIdle { state.selection.collapsed })
        assertTrue("the toolbar closed after the long press", compose.runOnIdle { toolbar.showing })
        assertTrue(
            "the toolbar has no Paste item",
            compose.runOnIdle { toolbar.items().any { it.key == TextContextMenuKeys.PasteKey } },
        )
        compose.runOnIdle { toolbar.click(TextContextMenuKeys.PasteKey) }
        compose.waitForIdle()
        assertEquals("Paste from the toolbar over the selection", "135790", text())
    }

    @Test
    fun aRangeSelectionStaysAndPasteReplacesIt() {
        show("4821")
        node.performTextInputSelection(TextRange(0, 2))
        compose.mainClock.autoAdvance = false
        compose.mainClock.advanceTimeByFrame()
        assertEquals("range selection one frame later", TextRange(0, 2), compose.runOnIdle { state.selection })
        compose.mainClock.autoAdvance = true
        paste("9")
        assertEquals("9 pasted over the first two digits", "921", text())
        assertEquals("cursor after the paste", TextRange(3), compose.runOnIdle { state.selection })
    }

    @Test
    fun digitsAndCursorSurviveRecreation() {
        val tester = StateRestorationTester(compose)
        tester.setContent { PaltaTheme { Column(Modifier.padding(24.dp).width(256.dp)) { CodeField("") } } }
        node.performTextInput("482")
        compose.waitForIdle()
        tester.emulateSavedInstanceStateRestore()
        compose.waitForIdle()
        assertEquals("digits after recreation", "482", text())
        assertEquals("cursor after recreation", TextRange(3), compose.runOnIdle { state.selection })
        node.performTextInput("1")
        compose.waitForIdle()
        assertEquals("typing after recreation", "4821", text())
    }

    @Test
    fun programmaticValueIsShownNormalizedAndKeptUntilTheNextEdit() {
        val raw = TextFieldState("48-21 77")
        val clean = TextFieldState("482177")
        compose.setContent {
            PaltaTheme {
                val base = PaltaTheme.colors.base
                Column(Modifier.background(base).padding(24.dp).width(256.dp), verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    CodeInput(raw, Modifier.testTag("raw").semantics { hintText = "Pasted code" })
                    CodeInput(clean, Modifier.testTag("clean").semantics { hintText = "Code" })
                }
            }
        }
        compose.waitForIdle()
        assertSamePixels("48-21 77 drawn as 482177", compose.onNodeWithTag("raw").pixels(), compose.onNodeWithTag("clean").pixels())
        assertEquals("raw text before an edit", "48-21 77", compose.runOnIdle { raw.text.toString() })

        val node = compose.onNodeWithTag("raw")
        node.requestFocus()
        node.performKeyInput { pressKey(Key.Backspace) }
        compose.waitForIdle()
        assertEquals("text after the first edit", "48217", compose.runOnIdle { raw.text.toString() })
    }
}
