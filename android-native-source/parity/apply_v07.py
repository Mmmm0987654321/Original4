from pathlib import Path
p=Path("android-native/app/src/main/java/com/hidedex/nativeapp/NativeFundsDashboard.kt")
src=p.read_text()
def replace_one(a,b,label):
    global src
    n=src.count(a)
    if n!=1:raise RuntimeError(label+": expected one match, found "+str(n))
    src=src.replace(a,b)
replace_one(
 '    var account by remember { mutableStateOf<MarketApi.Account?>(null) }',
 '''    var account by remember { mutableStateOf<MarketApi.Account?>(null) }
    var ledger by remember { mutableStateOf<List<NativeLedgerApi.Entry>>(emptyList()) }
    var ledgerLoading by remember { mutableStateOf(false) }
    var ledgerError by remember { mutableStateOf("") }''',
 "ledger state")
replace_one('    val since=when(period) {',
'''    LaunchedEffect(loaded) {
        if(loaded.isBlank())return@LaunchedEffect
        ledgerLoading=true
        ledgerError=""
        try {
            ledger=NativeLedgerApi.load(loaded,
                System.currentTimeMillis()-365L*86_400_000L,System.currentTimeMillis())
        } catch(e:Exception) {
            ledgerError="Ledger history could not be loaded"
            ledger=emptyList()
        } finally {
            ledgerLoading=false
        }
    }
    val since=when(period) {''', "ledger fetch")
replace_one(
'''    val filtered=fills.filter{f ->
        (filter=="All" || (filter=="Buy"&&f.side.equals("B",true)) ||
            (filter=="Sell"&&f.side.equals("A",true))) &&
            (search.isBlank() || f.coin.contains(search,true))
    }''',
'''    val filtered=ledger.filter{entry ->
        (filter=="All" || (filter=="Deposits" && entry.kind=="DEPOSIT") ||
            (filter=="Withdrawals" && entry.kind=="WITHDRAWAL") ||
            (filter=="Transfers" && entry.kind=="TRANSFER")) &&
            (search.isBlank() ||
                entry.label.contains(search,true) ||
                entry.kind.contains(search,true) ||
                entry.asset.contains(search,true) ||
                entry.hash.orEmpty().contains(search,true) ||
                entry.from.orEmpty().contains(search,true) ||
                entry.to.orEmpty().contains(search,true))
    }''',"ledger filters")
replace_one('Text("Public perpetual fills only (not deposits or transfers)",',
            'Text("Verified public deposits, withdrawals & transfers (past 365 days)",',
            "ledger subtitle")
replace_one('''                            append("Coin,Side,Price,Size,Timestamp\\n")
                            filtered.forEach{f ->
                                append(f.coin).append(",").append(f.side)
                                append(",").append(f.price).append(",")
                                append(f.size).append(",").append(f.time).append("\\n")
                            }''',
'''                            append("Type,Amount,Asset,Direction,Time,Hash,From,To,Fee\\n")
                            filtered.forEach{e ->
                                append(e.kind).append(",").append(e.amount?:"").append(",")
                                append(e.asset).append(",").append(e.direction).append(",")
                                append(e.time).append(",").append(e.hash?:"").append(",")
                                append(e.from?:"").append(",").append(e.to?:"").append(",")
                                append(e.fee?:"").append("\\n")
                            }''', "CSV export")
replace_one('Intent.createChooser(intent,"Export fills")','Intent.createChooser(intent,"Export ledger records")',
            "CSV label")
replace_one('listOf("All","Buy","Sell").forEach{t ->',
            'listOf("All","Deposits","Withdrawals","Transfers").forEach{t ->',
            "tabs")
replace_one('label={Text("Search asset")}', 'label={Text("Search hash, wallet, asset or type")}',
            "search label")
replace_one('Text(filtered.size.toString()+" public fill records loaded",fontSize=11.sp,color=muted)',
'''if(ledgerLoading) LinearProgressIndicator(Modifier.fillMaxWidth())
            if(ledgerError.isNotEmpty())Text(ledgerError,fontSize=11.sp,color=FPRed)
            Text(filtered.size.toString()+" verified ledger records loaded",fontSize=11.sp,color=muted)''',
            "ledger state text")
replace_one('''            filtered.forEach{f ->
                Row(Modifier.fillMaxWidth().padding(vertical=9.dp),
                    horizontalArrangement=Arrangement.SpaceBetween) {
                    Column {
                        Text(f.coin+" · "+f.side,fontWeight=FontWeight.SemiBold,fontSize=12.sp)
                        Text(SimpleDateFormat("dd MMM yyyy, HH:mm",Locale.US).format(Date(f.time)),
                            fontSize=10.sp,color=muted)
                    }
                    Column(horizontalAlignment=Alignment.End) {
                        Text(fmtFunds(f.price),fontSize=12.sp,fontWeight=FontWeight.SemiBold)
                        Text("Qty "+f.size.toString(),fontSize=10.sp,color=muted)
                    }
                }
                HorizontalDivider(color=border)
            }''',
'''            filtered.forEach{entry ->
                Column(Modifier.fillMaxWidth().padding(vertical=8.dp),
                    verticalArrangement=Arrangement.spacedBy(4.dp)) {
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                        Text(entry.label,fontWeight=FontWeight.Bold,fontSize=12.sp)
                        val sign=if(entry.direction=="IN") "+" else if(entry.direction=="OUT") "-" else ""
                        Text(sign+(entry.amount?.let(::fmtFunds)?:"—")+" "+entry.asset,
                            color=if(entry.direction=="IN")FPGreen
                                else if(entry.direction=="OUT")FPRed else MaterialTheme.colorScheme.onSurface,
                            fontSize=12.sp,fontWeight=FontWeight.Bold)
                    }
                    Text(SimpleDateFormat("dd MMM yyyy, HH:mm",Locale.US)
                        .format(Date(entry.time)),
                        color=muted,fontSize=10.sp)
                    if(entry.hash!=null)
                        Text(entry.hash.take(11)+"…"+entry.hash.takeLast(8),
                            color=muted,fontSize=10.sp)
                    if(entry.from!=null || entry.to!=null)
                        Text("From "+(entry.from?.take(8)?:"—")+" · To "+
                            (entry.to?.take(8)?:"—"),color=muted,fontSize=10.sp)
                }
                HorizontalDivider(color=border)
            }''',"ledger rows")
replace_one('Text("No matching records in the loaded period.",',
            'Text("No matching ledger records in the loaded one-year window.",',
            "empty text")
p.write_text(src)
print("Applied v0.7 ledger UI patch")
