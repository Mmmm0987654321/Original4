from pathlib import Path

root = Path("android-native/app/src/main/java/com/hidedex/nativeapp")
main = root / "MainActivity.kt"
store = root / "LocalPasswordStore.kt"
market = root / "NativeMarketTerminal.kt"
chart = root / "NativeChartWorkspace.kt"

def swap(src, old, new, name):
    count = src.count(old)
    assert count == 1, f"{name}: expected 1 match, saw {count}"
    return src.replace(old, new)

s = main.read_text()
s = swap(s, "import androidx.fragment.app.FragmentActivity",
    "import androidx.fragment.app.FragmentActivity\nimport androidx.core.view.WindowCompat\nimport kotlinx.coroutines.launch",
    "insets imports")
s = swap(s, "        super.onCreate(savedInstanceState)\n",
    "        super.onCreate(savedInstanceState)\n"
    "        WindowCompat.setDecorFitsSystemWindows(window, false)\n"
    "        window.statusBarColor = android.graphics.Color.TRANSPARENT\n"
    "        window.navigationBarColor = android.graphics.Color.TRANSPARENT\n", "decor insets")
s = swap(s, "            val isDark = dark.value\n",
    "            val isDark = dark.value\n"
    "            SideEffect {\n"
    "                WindowCompat.getInsetsController(window, window.decorView).apply {\n"
    "                    isAppearanceLightStatusBars = !isDark\n"
    "                    isAppearanceLightNavigationBars = !isDark\n"
    "                }\n"
    "            }\n", "bar icon contrast")
s = swap(s,
    "Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background)",
    "Surface(Modifier.fillMaxSize().safeDrawingPadding(), color = MaterialTheme.colorScheme.background)",
    "safe drawing root")

start = s.index("                        PasswordGate(\n")
end = s.index("\n                        )", start) + len("\n                        )")
s = s[:start] + """                        NativePinGate(
                            store = passwordStore,
                            biometricSupported = canUseBiometric && passwordStore.biometricsEnabled,
                            onUnlocked = { unlocked.value = true },
                            onBiometric = {
                                authenticateBiometric { success ->
                                    if (success) unlocked.value = true
                                }
                            }
                        )""" + s[end:]
a = s.index("@Composable\nprivate fun PasswordGate(")
b = s.index("private enum class Tab(", a)
s = s[:a] + s[b:]

# Compact, responsive mobile header. Root window now consumes status/nav bars.
s = swap(s, "height(72.dp).padding(horizontal = 12.dp)",
         "height(59.dp).padding(horizontal = 9.dp)", "header dimensions")
s = swap(s, "Modifier.size(width = 46.dp, height = 40.dp)",
         "Modifier.size(width = 35.dp, height = 33.dp)", "logo dimensions")
s = swap(s, 'Text("HIDEDEX", fontWeight = FontWeight.ExtraBold, fontSize = 20.sp, letterSpacing = 1.5.sp, maxLines = 1)',
         'Text("HIDEDEX", fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, letterSpacing = 1.sp, maxLines = 1)',
         "wordmark dimensions")
s = swap(s, 'contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp)',
         'contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)', "connect padding")
s = swap(s, 'modifier = Modifier.height(38.dp)', 'modifier = Modifier.height(34.dp)', "connect height")
s = swap(s, 'modifier = Modifier.size(37.dp)', 'modifier = Modifier.size(34.dp)', "theme/menu icon size if twice") if False else s
assert s.count("modifier = Modifier.size(37.dp)") == 2
s = s.replace("modifier = Modifier.size(37.dp)", "modifier = Modifier.size(34.dp)")
s = swap(s, "Row(Modifier.fillMaxWidth().height(64.dp))",
         "Row(Modifier.fillMaxWidth().height(60.dp))", "bottom bar height")
s = swap(s, "Text(when (tab) {",
         "Text(when (tab) {", "nav enum intact")
s = swap(s, "if (selected) MaterialTheme.colorScheme.surfaceVariant else MaterialTheme.colorScheme.surface",
         "if (selected) PrimaryBlue.copy(alpha = .09f) else MaterialTheme.colorScheme.surface", "nav selected background")
# The existing hamburger formerly jumped to Account instead of opening a menu.
s = swap(s, "    Scaffold(\n        containerColor = MaterialTheme.colorScheme.background,",
"""    val drawerState = rememberDrawerState(DrawerValue.Closed)
    val drawerScope = rememberCoroutineScope()
    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(modifier = Modifier.width(275.dp)) {
                Text("HIDEDEX", fontSize = 21.sp, fontWeight = FontWeight.Black,
                    modifier = Modifier.padding(21.dp))
                HorizontalDivider()
                Tab.entries.forEach { item ->
                    NavigationDrawerItem(
                        label = { Text(item.caption) },
                        selected = active == item,
                        onClick = {
                            active = item
                            drawerScope.launch { drawerState.close() }
                        },
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp)
                    )
                }
            }
        }
    ) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,""", "functional nav drawer")
s = swap(s, "onClick = { active = Tab.ACCOUNT },\n                        modifier = Modifier.size(34.dp)",
         "onClick = { drawerScope.launch { drawerState.open() } },\n                        modifier = Modifier.size(34.dp)",
         "hamburger opens drawer")
s = swap(s, "    if (showConnectInfo) AlertDialog(",
         "    }\n    if (showConnectInfo) AlertDialog(", "drawer closing brace")
main.write_text(s)

p = store.read_text()
p = swap(p, '    var biometricsEnabled: Boolean',
"""    val hasPin: Boolean get() = hasPassword && prefs.getBoolean("pin_mode", false)
    fun remainingPinLockoutSeconds(): Long {
        val left = prefs.getLong("pin_lock_until_ms", 0L) - System.currentTimeMillis()
        return (left.coerceAtLeast(0L) + 999L) / 1000L
    }
    private fun savePin(pin: String): Boolean {
        val salt = ByteArray(24).also { SecureRandom().nextBytes(it) }
        val hash = derive(pin, salt)
        prefs.edit().putString("password_salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .putString("password_hash", Base64.encodeToString(hash, Base64.NO_WRAP))
            .putBoolean("pin_mode", true)
            .putInt("pin_failed", 0).putLong("pin_lock_until_ms", 0L)
            .commit()
        return true
    }
    fun replaceLegacyPasswordWithPin(oldPassword: String, pin: String, confirmation: String): Boolean {
        if (!hasPassword || hasPin || !pin.matches(Regex("[0-9]{4,6}")) ||
            pin != confirmation || !verifyPassword(oldPassword)) return false
        return savePin(pin)
    }
    var biometricsEnabled: Boolean""", "store PIN mode and migration")
a = p.index("    fun createPassword(")
b = p.index("    fun verifyPassword(", a)
p = p[:a] + """    fun createPassword(password: String, confirmation: String): Boolean {
        if (hasPassword || !password.matches(Regex("[0-9]{4,6}")) ||
            password != confirmation) return false
        return savePin(password)
    }

""" + p[b:]
p = swap(p, "        if (password.isEmpty()) return false",
"""        if (password.isEmpty()) return false
        if (hasPin && (!password.matches(Regex("[0-9]{4,6}")) ||
                remainingPinLockoutSeconds() > 0)) return false""", "PIN format / rate limit")
old = """            MessageDigest.isEqual(expected, derive(password, salt))"""
new = """            val correct = MessageDigest.isEqual(expected, derive(password, salt))
            if (hasPin) {
                if (correct) {
                    prefs.edit().putInt("pin_failed", 0)
                        .putLong("pin_lock_until_ms", 0L).apply()
                } else {
                    val failures = prefs.getInt("pin_failed", 0) + 1
                    val cooldown = when {
                        failures >= 15 -> 10 * 60_000L
                        failures >= 10 -> 2 * 60_000L
                        failures >= 5 -> 30_000L
                        else -> 0L
                    }
                    prefs.edit().putInt("pin_failed", failures)
                        .putLong("pin_lock_until_ms",
                            if (cooldown > 0) System.currentTimeMillis() + cooldown else 0L)
                        .apply()
                }
            }
            correct"""
p = swap(p, old, new, "PIN verification throttling")
store.write_text(p)

m = market.read_text()
a = m.index("                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {\n                        Column(Modifier.width(35.dp)")
b = m.index("                    HorizontalDivider(color = border)", a)
m = m[:a] + """                    NativeChartWorkspace(candles, modifier = Modifier.fillMaxWidth().height(350.dp),
                        showVolume = mode == "Advanced", mode = mode)
""" + m[b:]
m = swap(m, "Native chart · drag to pan, pinch to zoom · drawing tools not yet available",
         "Native chart · select a drawing tool from the left rail; drag to place · pinch to zoom in Pan mode",
         "outdated fake chart notice")
market.write_text(m)

# Native tool controls belong in ONE working left rail, not duplicated top row.
c = chart.read_text()
c = swap(c, "import androidx.compose.foundation.horizontalScroll",
         "import androidx.compose.foundation.horizontalScroll\nimport androidx.compose.foundation.verticalScroll",
         "sidebar scrolling import")
a = c.index("    Column(modifier) {\n        if (advanced) {")
b = c.index("            NativeCandleChart(", a)
c = c[:a] + """    var showTools by remember { mutableStateOf(true) }
    Column(modifier) {
        Row(Modifier.fillMaxSize()) {
            if (advanced) {
                Column(
                    Modifier.width(if (showTools) 46.dp else 33.dp)
                        .fillMaxHeight()
                        .background(MaterialTheme.colorScheme.surface)
                        .verticalScroll(rememberScrollState()),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Text("☰", modifier = Modifier.clickable { showTools = !showTools }
                        .padding(7.dp), fontSize = 21.sp,
                        color = HdxBlue)
                    if (showTools) {
                        listOf(ChartTool.PAN, ChartTool.EDIT, ChartTool.LINE,
                            ChartTool.HORIZONTAL, ChartTool.RECTANGLE,
                            ChartTool.LONG, ChartTool.SHORT).forEach { candidate ->
                            Surface(
                                color = if (tool == candidate) HdxBlue.copy(alpha=.18f)
                                        else MaterialTheme.colorScheme.surface,
                                shape = RoundedCornerShape(6.dp),
                                border = androidx.compose.foundation.BorderStroke(
                                    1.dp, if (tool == candidate) HdxBlue
                                    else MaterialTheme.colorScheme.outlineVariant),
                                modifier = Modifier.size(39.dp).clickable { tool = candidate }
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text(candidate.shortLabel, color = if(tool == candidate) HdxBlue
                                        else MaterialTheme.colorScheme.onSurface, fontSize = 19.sp)
                                }
                            }
                        }
                        Text("↶", fontSize = 23.sp, color = HdxBlue,
                            modifier = Modifier.clickable {
                                if(drawings.isNotEmpty()) drawings.removeAt(drawings.lastIndex)
                            }.padding(5.dp))
                        Text(if (showDrawings) "◉" else "◎", fontSize = 20.sp,
                            color = HdxBlue, modifier = Modifier.clickable {
                                showDrawings = !showDrawings
                            }.padding(5.dp))
                        Box {
                            Text("⋯", color = HdxBlue,
                                modifier = Modifier.clickable { menuExpanded = true }
                                    .padding(5.dp), fontSize = 24.sp)
                            DropdownMenu(expanded = menuExpanded,
                                onDismissRequest = { menuExpanded = false }) {
                                DropdownMenuItem(
                                    text = { Text("Clear chart drawings") },
                                    onClick = {
                                        drawings.clear(); draft = null; activeIndex = -1
                                        menuExpanded = false
                                    }
                                )
                            }
                        }
                    }
                }
            }
            Box(Modifier.weight(1f).fillMaxHeight()) {
""" + c[b:]
# original source closes its outer Column and function; Row is new
assert c.rstrip().endswith("    }\n}")
c = c.rstrip()[:-len("    }\n}")] + "        }\n    }\n}\n"
chart.write_text(c)
print("Applied v0.5 patch to MainActivity, LocalPasswordStore, NativeMarketTerminal and NativeChartWorkspace")
