package app.strova.kotlin.ui

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.Subscriptions
import androidx.compose.material.icons.filled.VideoLibrary
import androidx.compose.material.icons.outlined.EmojiEmotions
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import app.strova.kotlin.MainActivity
import app.strova.kotlin.data.Yt
import app.strova.kotlin.player.Music
import app.strova.kotlin.ui.screens.AboutScreen
import app.strova.kotlin.ui.screens.ChannelScreen
import app.strova.kotlin.ui.screens.FeedScreen
import app.strova.kotlin.ui.screens.HomeScreen
import app.strova.kotlin.ui.screens.LibraryScreen
import app.strova.kotlin.ui.screens.MoodScreen
import app.strova.kotlin.ui.screens.MoodsScreen
import app.strova.kotlin.ui.screens.MusicPlayerSheet
import app.strova.kotlin.ui.screens.MusicScreen
import app.strova.kotlin.ui.screens.SearchScreen
import app.strova.kotlin.ui.screens.SettingsScreen
import app.strova.kotlin.ui.screens.WatchScreen
import coil.compose.AsyncImage
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** What every screen needs: navigation + short messages ("toast"). */
class Nav(val nav: NavHostController, private val snack: SnackbarHostState, private val scope: kotlinx.coroutines.CoroutineScope) {
    fun video(id: String, t: Long? = null) = nav.navigate("watch/$id" + (t?.let { "?t=$it" } ?: ""))
    fun channel(id: String) { if (id.isNotEmpty()) nav.navigate("channel/" + Uri.encode(id)) }
    fun search(q: String, f: String = Yt.ALL) = nav.navigate("search?q=" + Uri.encode(q) + "&f=" + f)
    fun go(route: String) = nav.navigate(route)
    fun back() { if (!nav.popBackStack()) nav.navigate("home") }
    fun toast(text: String) { scope.launch { snack.currentSnackbarData?.dismiss(); snack.showSnackbar(text) } }
    var openPlayer: () -> Unit = {}
}

val LocalNav = staticCompositionLocalOf<Nav> { error("no nav") }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StrovaRoot(activity: MainActivity) {
    val navController = rememberNavController()
    val snack = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val nav = remember { Nav(navController, snack, scope) }
    val entry by navController.currentBackStackEntryAsState()
    val route = entry?.destination?.route ?: "home"
    val inPip by activity.inPip
    var searching by remember { mutableStateOf(false) }
    var playerOpen by remember { mutableStateOf(false) }
    var fullscreen by remember { mutableStateOf(false) }
    nav.openPlayer = { playerOpen = true }

    val request by activity.openRequest
    LaunchedEffect(request) {
        val r = request ?: return@LaunchedEffect
        activity.openRequest.value = null
        if (r == "player") playerOpen = true else navController.navigate(r)
    }
    val err by Music.error.collectAsState()
    LaunchedEffect(err) { err?.let { nav.toast(it); Music.clearError() } }

    CompositionLocalProvider(LocalNav provides nav) {
        val watching = route.startsWith("watch")
        GridLayout.cols = (androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp / 340).coerceIn(1, 4)
        Scaffold(
            modifier = Modifier.background(MaterialTheme.colorScheme.background).strovaGlow(LocalDark.current),
            containerColor = Color.Transparent,
            contentColor = MaterialTheme.colorScheme.onBackground,
            snackbarHost = { SnackbarHost(snack) },
            topBar = {
                if (!inPip && !fullscreen && !watching) {
                    if (searching) SearchBar(onClose = { searching = false }, onSearch = { searching = false; nav.search(it) })
                    else TopAppBar(
                        title = {
                            Brand(Modifier.clickable { navController.navigate("home") { popUpTo("home") { inclusive = true } } })
                        },
                        colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent),
                        navigationIcon = {
                            if (navController.previousBackStackEntry != null && route !in TABS.map { it.first }) {
                                IconButton(onClick = { nav.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Zurück") }
                            }
                        },
                        actions = {
                            IconButton(onClick = { searching = true }) { Icon(Icons.Filled.Search, "Suchen") }
                            IconButton(onClick = { nav.go("settings") }) { Icon(Icons.Filled.Settings, "Einstellungen") }
                        },
                    )
                }
            },
            bottomBar = {
                if (!inPip && !fullscreen) Column {
                    MiniPlayer { playerOpen = true }
                    if (!watching) NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer, tonalElevation = 0.dp) {
                        TABS.forEach { (r, label) ->
                            NavigationBarItem(
                                selected = route == r || (r == "music" && route.startsWith("music")) || (r == "library/{tab}" && route.startsWith("library")),
                                onClick = {
                                    navController.navigate(if (r == "library/{tab}") "library/history" else r) {
                                        popUpTo("home") { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                icon = { Icon(tabIcon(r), label) },
                                colors = NavigationBarItemDefaults.colors(indicatorColor = Violet.copy(alpha = .2f), selectedIconColor = Violet, selectedTextColor = MaterialTheme.colorScheme.onSurface),
                                label = { Text(label, fontSize = 11.sp, maxLines = 1, softWrap = false, overflow = androidx.compose.ui.text.style.TextOverflow.Visible) },
                            )
                        }
                    }
                }
            },
        ) { pad ->
            Box(Modifier.fillMaxSize().padding(if (inPip || fullscreen) androidx.compose.foundation.layout.PaddingValues(0.dp) else pad)) {
                NavHost(navController, startDestination = "home") {
                    composable("home") { HomeScreen() }
                    composable("moods") { MoodsScreen() }
                    composable("mood/{key}") { MoodScreen(it.arguments?.getString("key") ?: "") }
                    composable("search?q={q}&f={f}", listOf(navArgument("q") { defaultValue = "" }, navArgument("f") { defaultValue = Yt.ALL })) {
                        SearchScreen(it.arguments?.getString("q") ?: "", it.arguments?.getString("f") ?: Yt.ALL)
                    }
                    composable("watch/{id}?t={t}", listOf(navArgument("t") { type = NavType.LongType; defaultValue = -1L })) {
                        WatchScreen(it.arguments?.getString("id") ?: "", (it.arguments?.getLong("t") ?: -1L).takeIf { t -> t >= 0 }, activity, inPip) { fs -> fullscreen = fs }
                    }
                    composable("channel/{id}") { ChannelScreen(it.arguments?.getString("id") ?: "") }
                    composable("feed") { FeedScreen() }
                    composable("library/{tab}") { LibraryScreen(it.arguments?.getString("tab") ?: "history") }
                    composable("music") { MusicScreen("") }
                    composable("music/{tab}") { MusicScreen(it.arguments?.getString("tab") ?: "") }
                    composable("music/{tab}/{arg}") { MusicScreen(it.arguments?.getString("tab") ?: "", it.arguments?.getString("arg")) }
                    composable("settings") { SettingsScreen() }
                    composable("about") { AboutScreen() }
                }
            }
        }
        if (playerOpen) {
            ModalBottomSheet(
                onDismissRequest = { playerOpen = false },
                sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
                containerColor = MaterialTheme.colorScheme.background,
            ) { MusicPlayerSheet { playerOpen = false } }
        }
    }
}

private val TABS = listOf("home" to "Start", "music" to "Musik", "moods" to "Stimmung", "feed" to "Abos", "library/{tab}" to "Sammlung")
private fun tabIcon(r: String) = when (r) {
    "home" -> Icons.Filled.Home
    "music" -> Icons.Filled.MusicNote
    "moods" -> Icons.Outlined.EmojiEmotions
    "feed" -> Icons.Filled.Subscriptions
    else -> Icons.Filled.VideoLibrary
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SearchBar(onClose: () -> Unit, onSearch: (String) -> Unit) {
    var q by remember { mutableStateOf("") }
    var sug by remember { mutableStateOf(emptyList<String>()) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    LaunchedEffect(q) {
        if (q.length < 2) { sug = emptyList(); return@LaunchedEffect }
        delay(250)
        sug = Yt.suggestions(q)
    }
    Column(Modifier.background(MaterialTheme.colorScheme.background).padding(top = 36.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onClose) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Schließen") }
            TextField(
                value = q, onValueChange = { q = it }, singleLine = true,
                placeholder = { Text("Videos, Musik, Kanäle suchen") },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { if (q.isNotBlank()) onSearch(q.trim()) }),
                colors = TextFieldDefaults.colors(focusedIndicatorColor = Color.Transparent, unfocusedIndicatorColor = Color.Transparent),
                shape = RoundedCornerShape(24.dp),
                modifier = Modifier.weight(1f).focusRequester(focus),
            )
            if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { Icon(Icons.Filled.Close, "Leeren") }
        }
        LazyColumn {
            items(sug) { s ->
                Row(Modifier.fillMaxWidth().clickable { onSearch(s) }.padding(horizontal = 20.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Search, null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.width(14.dp))
                    Text(s)
                }
            }
        }
    }
}

@Composable
private fun MiniPlayer(onOpen: () -> Unit) {
    val cur by Music.current.collectAsState()
    val playing by Music.playing.collectAsState()
    val pos by Music.position.collectAsState()
    val t = cur ?: return
    Column(Modifier.background(MaterialTheme.colorScheme.surfaceContainerHigh)) {
        if (pos.second > 0) LinearProgressIndicator(progress = { (pos.first.toFloat() / pos.second).coerceIn(0f, 1f) }, modifier = Modifier.fillMaxWidth().height(2.dp))
        Row(Modifier.fillMaxWidth().clickable(onClick = onOpen).padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            AsyncImage("https://i.ytimg.com/vi/${t.id}/mqdefault.jpg", null, contentScale = ContentScale.Crop,
                modifier = Modifier.size(44.dp).clip(RoundedCornerShape(8.dp)))
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(t.title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold)
                Text(t.uploaderName.removeSuffix(" - Topic"), maxLines = 1, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            IconButton(onClick = { Music.toggle() }) { Icon(if (playing) Icons.Filled.Pause else Icons.Filled.PlayArrow, if (playing) "Pause" else "Abspielen") }
            IconButton(onClick = { Music.next() }) { Icon(Icons.Filled.SkipNext, "Nächster") }
        }
    }
}
