from pathlib import Path
root=Path("android-native")
main=root/"app/src/main/java/com/hidedex/nativeapp/MainActivity.kt"
gradle=root/"app/build.gradle.kts"
s=main.read_text()
for name in ("Icons","outlined.Explore","outlined.ShowChart",
             "outlined.AccountBalanceWallet","outlined.PersonOutline"):
    imp="import androidx.compose.material.icons."+name+"\n"
    if s.count(imp)!=1: raise RuntimeError("missing material icons import: "+imp)
    s=s.replace(imp,"")
start=s.index("Icon(imageVector = when (tab) {")
end=s.index("}, contentDescription = tab.caption,",start)+len("}, contentDescription = tab.caption,")
s=s[:start]+"""Icon(painter = painterResource(when(tab) {
                                Tab.MARKET -> R.drawable.hdx_nav_compass
                                Tab.TRADE -> R.drawable.hdx_nav_activity
                                Tab.FUNDS -> R.drawable.hdx_nav_briefcase
                                Tab.ACCOUNT -> R.drawable.hdx_nav_person
                            }), contentDescription = tab.caption,"""+s[end:]
main.write_text(s)
g=gradle.read_text()
dep='    implementation("androidx.compose.material:material-icons-extended")\n'
if g.count(dep)!=1:raise RuntimeError("Extended icon dependency not found")
g=g.replace(dep,"")
if g.count("versionCode = 7")!=1:raise RuntimeError("Wrong base version")
g=g.replace("versionCode = 7","versionCode = 8")
if g.count('versionName = "0.7.0-native-ledger-preview"')!=1:raise RuntimeError("Wrong app version")
g=g.replace('versionName = "0.7.0-native-ledger-preview"',
            'versionName = "0.8.0-native-parity-preview"')
gradle.write_text(g)
print("Applied v0.8 lightweight website-style bottom icons; removed 30MB icon dependency.")
