package io.palta.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Navy = Color(0xFF1F3A5F)
private val Coral = Color(0xFFE8674A)
private val Sand = Color(0xFFF4E3C1)
private val Pine = Color(0xFF2F5D50)

/** Two bands of color standing in for a picture. */
@Composable
private fun Artwork(top: Color, bottom: Color, modifier: Modifier = Modifier.fillMaxSize()) {
    Box(
        modifier.drawBehind {
            drawRect(bottom)
            drawRect(top, size = size.copy(height = size.height / 2))
        },
    )
}

private val Checkboxes = GoldenGroup("checkbox", "Checkbox") {
    Section(header = "Playback") {
        ListRow(
            "Auto-play on boot", checked = true, onCheckedChange = {},
            subtitle = "Starts the last playlist when the screen turns on", control = ListRowControl.Checkbox,
        )
        ListRow("Shuffle", checked = false, onCheckedChange = {}, control = ListRowControl.Checkbox)
        ListRow("Lock volume", checked = true, onCheckedChange = {}, enabled = false, control = ListRowControl.Checkbox)
        ListRow("Mirror display", checked = false, onCheckedChange = {}, enabled = false, control = ListRowControl.Checkbox)
        ListRow("Sync playlist", checked = false, onCheckedChange = {}, loading = true, control = ListRowControl.Checkbox)
        ListRow("Night mode", checked = true, onCheckedChange = {}, loading = true, control = ListRowControl.Checkbox)
    }
}

private val Thumbnails = GoldenGroup("thumbnail", "Thumbnail") {
    Section(header = "Content") {
        ListRow(
            "Lobby welcome", subtitle = "Image, 1920 x 1080", value = "10 s", onClick = {},
            thumbnail = { Artwork(Navy, Coral) },
        )
        ListRow("Summer menu", subtitle = "Image, 1080 x 1920", onClick = {}, thumbnail = { Artwork(Sand, Color.White) })
        ListRow(
            "Opening hours", checked = true, onCheckedChange = {}, subtitle = "Shown from 8:00",
            thumbnail = { Artwork(Color.Black, Pine) },
        )
        ListRow("Price list", subtitle = "Preparing the preview", onClick = {}, thumbnail = {})
    }
}

private val CompactThumbnails = GoldenGroup("thumbnail-compact", "Compact thumbnail") {
    Section(header = "Recent") {
        ListRow("Lobby welcome", value = "10 s", compact = true, onClick = {}, thumbnail = { Artwork(Navy, Coral) })
        ListRow("Summer menu", compact = true, onClick = {}, thumbnail = { Artwork(Sand, Color.White) })
    }
}

private val Selection = GoldenGroup("selection", "Selection") {
    Section(header = "Content") {
        ListRow(
            "Lobby welcome", subtitle = "Image, 1920 x 1080", value = "10 s", onClick = {},
            thumbnail = { Artwork(Navy, Coral) }, selected = true,
        )
        ListRow(
            "Menu", subtitle = "Image", onClick = {},
            thumbnail = { Artwork(Sand, Color.White) }, selected = false, trailing = { Badge("New", tone = PaltaTone.Info) },
        )
        ListRow("Opening hours", onClick = {}, thumbnail = { Artwork(Color.Black, Pine) }, compact = true, selected = true)
        ListRow("Price list", onClick = {}, enabled = false, thumbnail = {}, selected = false)
    }
}

/** Pictures larger than their thumbnails, in both row heights. */
private val ThumbnailClip = GoldenGroup("thumbnail-clip", "Thumbnail clip") {
    Section {
        for (compact in listOf(false, true)) {
            ListRow(
                if (compact) "Summer menu" else "Lobby welcome", compact = compact,
                thumbnail = { Artwork(Coral, Sand, Modifier.requiredSize(60.dp)) },
            )
        }
    }
}

private val Groups = listOf(Checkboxes, Thumbnails, CompactThumbnails, Selection)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class ListRowSelectionAndThumbnailGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "list-row")

    @Test
    fun everyAppearance() {
        for (group in Groups) {
            for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
        }
    }

    @Test
    fun checkboxAccents() {
        recorder.record(Checkboxes, "carbon-blue", accentColor = PaltaAccent.Blue)
        recorder.record(Checkboxes, "paper-violet", PaltaAppearance.Paper, PaltaAccent.Violet)
    }

    @Test
    fun rtl() {
        for (group in Groups) recorder.record(group, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        for (group in Groups) recorder.record(group, "font2x", scale = 2f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        for (group in Groups) recorder.record(group, "320dp")
    }

    @Test
    @Config(sdk = [31], qualifiers = Phone)
    fun thumbnailClipOnSdk31() = recorder.record(ThumbnailClip, "sdk31")
}
