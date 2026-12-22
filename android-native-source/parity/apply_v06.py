from pathlib import Path

root=Path("android-native/app/src/main/java/com/hidedex/nativeapp")
main=root/"MainActivity.kt"
market=root/"NativeMarketTerminal.kt"
gradle=Path("android-native/app/build.gradle.kts")

def replace_one(content, old, new, label):
    matches=content.count(old)
    if matches != 1:
        raise RuntimeError(label+" expected once, got "+str(matches))
    return content.replace(old,new)

s=main.read_text()
s=replace_one(s,
    "Tab.TRADE -> LiveNativeMarkets(showTradePanel = true)",
    "Tab.TRADE -> NativeTradeDesk()", "trade route")
s=replace_one(s,
    "Tab.FUNDS -> Box(Modifier.padding(14.dp)) { WatchOnlyAccountScreen() }",
    "Tab.FUNDS -> NativeFundsDashboard()", "funds route")

# Sidebar matches website sections. Unsupported features explain their status;
# never display a false connected-wallet account or silently do nothing.
s=replace_one(s,
    "    var showConnectInfo by remember { mutableStateOf(false) }",
    "    var showConnectInfo by remember { mutableStateOf(false) }\n"
    "    var drawerInfo by remember { mutableStateOf(\"\") }", "drawer action state")
old="""                Text("HIDEDEX", fontSize = 21.sp, fontWeight = FontWeight.Black,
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
                }"""
new="""                Text("HIDEDEX", fontSize = 21.sp, fontWeight = FontWeight.Black,
                    modifier = Modifier.padding(21.dp))
                HorizontalDivider()
                Column(Modifier.fillMaxWidth().padding(13.dp),
                    verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    Text("SECURE NODE", fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontWeight = FontWeight.Bold)
                    Text("Wallet not connected",
                        fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    Text("Available public balances can be viewed in Funds.",
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                HorizontalDivider()
                listOf("Market", "Trade", "Funds", "Introduction",
                    "Time Machine", "Referrals", "My Watchlist").forEach { item ->
                    NavigationDrawerItem(
                        label = { Text(item, fontSize=14.sp) },
                        selected = when(item) {
                            "Market" -> active==Tab.MARKET
                            "Trade" -> active==Tab.TRADE
                            "Funds" -> active==Tab.FUNDS
                            else -> false
                        },
                        onClick = {
                            when(item) {
                                "Market" -> active=Tab.MARKET
                                "Trade" -> active=Tab.TRADE
                                "Funds" -> active=Tab.FUNDS
                                else -> drawerInfo=item+
                                    " is not yet implemented in the native app."
                            }
                            drawerScope.launch { drawerState.close() }
                        },
                        modifier=Modifier.padding(horizontal=10.dp)
                    )
                }
                Spacer(Modifier.weight(1f))
                HorizontalDivider()
                listOf("Support & FAQ","Settings","Disconnect").forEach { item ->
                    NavigationDrawerItem(
                        label={ Text(item,fontSize=14.sp) },
                        selected=item=="Settings" && active==Tab.ACCOUNT,
                        onClick={
                            if(item=="Settings") active=Tab.ACCOUNT
                            else if(item=="Disconnect") drawerInfo=
                                "No native wallet session is connected. Your local app PIN remains active."
                            else {
                                active=Tab.ACCOUNT
                                drawerInfo="Support resources are available through HideDex. An authenticated support session is not integrated."
                            }
                            drawerScope.launch { drawerState.close() }
                        },modifier=Modifier.padding(horizontal=10.dp)
                    )
                }
                Spacer(Modifier.height(17.dp))"""
s=replace_one(s,old,new,"website-style drawer navigation")
s=replace_one(s,"    if (showConnectInfo) AlertDialog(",
"""    if (drawerInfo.isNotEmpty()) AlertDialog(
        onDismissRequest={drawerInfo=""},
        title={Text("HideDex")},
        text={Text(drawerInfo)},
        confirmButton={TextButton(onClick={drawerInfo=""}){Text("Close")}}
    )
    if (showConnectInfo) AlertDialog(""","drawer info panel")

# Use recognizable native outline icons on the mobile four-tab bar.
s=replace_one(s,"import androidx.fragment.app.FragmentActivity",
"""import androidx.fragment.app.FragmentActivity
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.ShowChart
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.PersonOutline""", "Material icon imports")
old="""Text(when (tab) {
                                Tab.MARKET -> "⊙"; Tab.TRADE -> "∿"; Tab.FUNDS -> "▣"; Tab.ACCOUNT -> "♙"
                            }, fontSize = 22.sp, fontWeight = FontWeight.Medium,
                                color = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant)"""
new="""Icon(imageVector = when (tab) {
                                Tab.MARKET -> Icons.Outlined.Explore
                                Tab.TRADE -> Icons.Outlined.ShowChart
                                Tab.FUNDS -> Icons.Outlined.AccountBalanceWallet
                                Tab.ACCOUNT -> Icons.Outlined.PersonOutline
                            }, contentDescription = tab.caption,
                                modifier=Modifier.size(25.dp),
                                tint=if(selected) MaterialTheme.colorScheme.onSurface
                                    else MaterialTheme.colorScheme.onSurfaceVariant)"""
s=replace_one(s,old,new,"native bottom icons")
main.write_text(s)

g=gradle.read_text()
g=replace_one(g,
    '    implementation("androidx.compose.material3:material3")',
    '    implementation("androidx.compose.material3:material3")\n'
    '    implementation("androidx.compose.material:material-icons-extended")',
    "native icons dependency")
g=replace_one(g,"versionCode = 5","versionCode = 6","version code")
g=replace_one(g,'versionName = "0.5.0-native-ui-pin-preview"',
    'versionName = "0.6.0-native-dashboard-preview"',"version string")
gradle.write_text(g)

# The default mobile coin selection remains user-controlled, not a fake wallet state.
m=market.read_text()
m=replace_one(m,'    var coin by remember { mutableStateOf("BTC") }',
    '    var coin by remember { mutableStateOf("BTC") }',"retain coin selector")
market.write_text(m)
print("Applied v0.6 native Trade/Funds/dashboard navigation patch")
