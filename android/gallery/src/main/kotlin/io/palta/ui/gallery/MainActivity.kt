package io.palta.ui.gallery

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.palta.ui.R
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme

private val Title = TextStyle(
    fontFamily = FontFamily(Font(R.font.mona_sans)),
    fontSize = 16.sp,
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bars = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
        val route = intent.getStringExtra("route")
        val jank = intent.getBooleanExtra("jank", false)
        setContent {
            PaltaTheme {
                Box(Modifier.fillMaxSize().background(PaltaTheme.colors.base).safeDrawingPadding()) {
                    if (route == "motion") Motion() else SyntheticList(jank)
                }
            }
        }
    }
}

@Composable
private fun SyntheticList(jank: Boolean) {
    val state = rememberLazyListState()
    val colors = PaltaTheme.colors
    val muted = colors.inkMuted
    val cubePainter = rememberVectorPainter(PaltaIcons.Cube)
    val mutedTint = remember(muted) { ColorFilter.tint(muted) }
    val rowModifier = Modifier.fillMaxWidth().background(colors.group)
        .heightIn(min = 64.dp).padding(horizontal = 16.dp, vertical = 8.dp)
    val iconModifier = Modifier.size(22.dp)
    val titleStyle = Title.copy(color = colors.inkStrong)
    val subtitleStyle = Title.copy(color = muted, fontSize = 14.sp)
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        state = state,
        contentPadding = PaddingValues(16.dp),
    ) {
        items(200, key = { it }, contentType = { "row" }) { index ->
            if (jank) {
                remember(index) {
                    if (Snapshot.withoutReadObservation { state.isScrollInProgress }) {
                        Thread.sleep(28L)
                    }
                }
            }
            Row(
                modifier = rowModifier,
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Image(
                    painter = cubePainter,
                    contentDescription = null,
                    modifier = iconModifier,
                    colorFilter = mutedTint,
                )
                Column {
                    BasicText("Box ${index + 1}", style = titleStyle)
                    BasicText("Rack ${index / 10 + 1}, slot ${index % 10 + 1}", style = subtitleStyle)
                }
            }
        }
    }
}

@Composable
private fun Motion() {
    val colors = PaltaTheme.colors
    var active by remember { mutableStateOf(false) }
    val distance by animateDpAsState(if (active) 160.dp else 0.dp, tween(durationMillis = 300))
    val color by animateColorAsState(
        if (active) colors.success.ink else colors.inkMuted,
        tween(durationMillis = 300),
    )
    Column(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(32.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.width(208.dp)) {
            Box(Modifier.offset(x = distance).size(48.dp).background(color, RoundedCornerShape(14.dp)))
        }
        BasicText(
            "Trigger motion",
            modifier = Modifier.clip(RoundedCornerShape(14.dp)).background(colors.group)
                .clickable(role = Role.Button) { active = !active }
                .padding(horizontal = 24.dp, vertical = 16.dp),
            style = Title,
            color = { colors.inkStrong },
        )
    }
}
