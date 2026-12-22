package com.hidedex.nativeapp

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val FPBlue=Color(0xFF3B82F6)
private val FPGreen=Color(0xFF10B99A)
private val FPRed=Color(0xFFE74A5D)
private fun fmtFunds(n:Double)=String.format(Locale.US,"%,.2f",n)
private fun shortPublicAddress(s:String) = if(s.length==42) s.take(7)+"…"+s.takeLast(5) else "Not connected"

/** Live public balance and fills. Does NOT create fake deposit/withdrawal records. */
@Composable
internal fun NativeFundsDashboard() {
    var entered by remember { mutableStateOf("") }
    var loaded by remember { mutableStateOf("") }
    var account by remember { mutableStateOf<MarketApi.Account?>(null) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }
    var alert by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf("All") }
    var period by remember { mutableStateOf("24H") }
    var search by remember { mutableStateOf("") }
    var showPositions by remember { mutableStateOf(true) }
    val ctx=LocalContext.current
    val muted=MaterialTheme.colorScheme.onSurfaceVariant
    val border=MaterialTheme.colorScheme.outlineVariant
    LaunchedEffect(loaded) {
        if(loaded.isBlank())return@LaunchedEffect
        busy=true;error=""
        try { account=MarketApi.account(loaded) }
        catch(e:Exception) { account=null;error="Public wallet data not available" }
        finally { busy=false }
    }
    val since=when(period) {
        "24H" -> System.currentTimeMillis()-86_400_000L
        "7D" -> System.currentTimeMillis()-7L*86_400_000L
        "30D" -> System.currentTimeMillis()-30L*86_400_000L
        else -> 0L
    }
    val fills=account?.fills.orEmpty().filter{it.time>=since}
    val filtered=fills.filter{f ->
        (filter=="All" || (filter=="Buy"&&f.side.equals("B",true)) ||
            (filter=="Sell"&&f.side.equals("A",true))) &&
            (search.isBlank() || f.coin.contains(search,true))
    }
    Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(0.dp)) {
        Column(Modifier.fillMaxWidth().padding(13.dp),verticalArrangement=Arrangement.spacedBy(11.dp)) {
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,
                verticalAlignment=Alignment.CenterVertically) {
                Column {
                    Text("PERPETUAL ACCOUNT EQUITY",color=muted,fontSize=11.sp,fontWeight=FontWeight.Bold)
                    Spacer(Modifier.height(7.dp))
                    Text(account?.equity?.let {fmtFunds(it)+" USDC"} ?: "— USDC",
                        fontSize=27.sp,fontWeight=FontWeight.Black)
                    Text("Verified public account data only",fontSize=11.sp,color=muted)
                }
                Surface(border=BorderStroke(1.dp,border),shape=RoundedCornerShape(8.dp)) {
                    Text("▤ Unified",Modifier.padding(9.dp),fontSize=11.sp)
                }
            }
            OutlinedTextField(value=entered,onValueChange={entered=it.trim().take(42)},
                placeholder={Text("Public wallet address (0x…)")},
                singleLine=true,modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(8.dp))
            Row(verticalAlignment=Alignment.CenterVertically,
                horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                Button(onClick={loaded=entered},enabled=!busy &&
                    entered.matches(Regex("0x[0-9a-fA-F]{40}")),
                    shape=RoundedCornerShape(8.dp),
                    colors=ButtonDefaults.buttonColors(containerColor=FPBlue)) {
                    Text(if(busy)"Loading…" else "View Funds",fontSize=12.sp)
                }
                Text(shortPublicAddress(loaded),fontSize=11.sp,color=muted)
            }
            if(busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            if(error.isNotEmpty()) Text(error,color=FPRed,fontSize=12.sp)
        }
        HorizontalDivider(color=border)
        Row(Modifier.fillMaxWidth()) {
            FundsActionTile("DEPOSIT","Add funds",true,Modifier.weight(1f)) {
                alert="Deposit signing and verification are not available in this native preview."
            }
            VerticalDivider(color=border)
            FundsActionTile("WITHDRAWAL","Send funds",false,Modifier.weight(1f)) {
                alert="Withdrawal signing and verification are not available in this native preview."
            }
        }
        HorizontalDivider(color=border)
        Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                FundsMetric("SPOT AVAILABLE","Not loaded",Modifier.weight(1f))
                FundsMetric("PERPETUAL BALANCE",account?.equity?.let{fmtFunds(it)+" USDC"} ?: "—",Modifier.weight(1f))
            }
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                FundsMetric("AVAILABLE FOR TRADE",account?.withdrawable?.let{fmtFunds(it)+" USDC"} ?: "—",Modifier.weight(1f))
                FundsMetric("MARGIN IN TRADE","Not loaded",Modifier.weight(1f))
            }
            Text("Spot balances, deposits and transfers need additional authenticated integrations.",
                fontSize=10.sp,color=muted)
        }
        HorizontalDivider(color=border)
        Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
            Text("ASSET ALLOCATION",fontSize=15.sp,fontWeight=FontWeight.Black)
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,
                horizontalArrangement=Arrangement.spacedBy(17.dp)) {
                Box(Modifier.size(120.dp),contentAlignment=Alignment.Center) {
                    Canvas(Modifier.fillMaxSize()) {
                        drawArc(FPGreen,-90f,300f,useCenter=false,style=Stroke(width=15.dp.toPx()))
                    }
                    Column(horizontalAlignment=Alignment.CenterHorizontally) {
                        Text("PERP",fontSize=11.sp,color=muted)
                        Text(account?.equity?.let(::fmtFunds) ?: "—",
                            fontWeight=FontWeight.Black,fontSize=18.sp)
                        Text("USDC",fontSize=10.sp,color=muted)
                    }
                }
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(12.dp)) {
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                        Text("● Perp Equity",fontSize=12.sp,color=FPGreen)
                        Text(account?.equity?.let{fmtFunds(it)+" USDC"}?:"—",fontSize=12.sp)
                    }
                    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                        Text("● Spot Altcoins",fontSize=12.sp,color=muted)
                        Text("Not loaded",fontSize=11.sp,color=muted)
                    }
                }
            }
        }
        HorizontalDivider(color=border)
        Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
            Text("PERFORMANCE ANALYTICS & FEES",fontSize=15.sp,fontWeight=FontWeight.Black)
            Row(Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                listOf("24H","7D","30D","All Time").forEach{p ->
                    FundsChip(p,period==p){period=p}
                }
            }
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                FundsMetric("UNREALIZED PNL",account?.positions
                    ?.sumOf{it.unrealizedPnl}?.let{fmtFunds(it)+" USDC"} ?: "—",Modifier.weight(1f))
                FundsMetric("RECENT FILLS",fills.size.toString(),Modifier.weight(1f))
            }
            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                FundsMetric("TOTAL VOLUME","Unavailable",Modifier.weight(1f))
                FundsMetric("FEES","Unavailable",Modifier.weight(1f))
            }
            Row(Modifier.fillMaxWidth().clickable {showPositions=!showPositions},
                horizontalArrangement=Arrangement.SpaceBetween) {
                Text("OPEN POSITIONS",fontWeight=FontWeight.Bold,fontSize=13.sp)
                Text(if(showPositions)"Hide ˄" else "Show ˅",color=FPBlue,fontSize=12.sp)
            }
            if(showPositions) {
                account?.positions?.forEach{p ->
                    Row(Modifier.fillMaxWidth().padding(vertical=8.dp),
                        horizontalArrangement=Arrangement.SpaceBetween) {
                        Column {
                            Text(p.coin+" · "+if(p.size>=0)"LONG" else "SHORT",
                                fontSize=12.sp,fontWeight=FontWeight.Bold)
                            Text("Entry "+fmtFunds(p.entry)+"  ·  Size "+p.size.toString(),
                                fontSize=11.sp,color=muted)
                        }
                        Text(fmtFunds(p.unrealizedPnl)+" USDC",
                            color=if(p.unrealizedPnl>=0) FPGreen else FPRed,fontSize=12.sp)
                    }
                    HorizontalDivider(color=border)
                }
                if(account?.positions?.isEmpty()==true) Text("No open perpetual positions",
                    fontSize=12.sp,color=muted)
            }
        }
        HorizontalDivider(color=border)
        Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,
                horizontalArrangement=Arrangement.SpaceBetween) {
                Column {
                    Text("TRANSACTION HISTORY",fontSize=15.sp,fontWeight=FontWeight.Black)
                    Text("Public perpetual fills only (not deposits or transfers)",
                        fontSize=10.sp,color=muted)
                }
                TextButton(onClick={
                    if(filtered.isEmpty())alert="No fills available to export."
                    else {
                        val csv=buildString {
                            append("Coin,Side,Price,Size,Timestamp\n")
                            filtered.forEach{f ->
                                append(f.coin).append(",").append(f.side)
                                append(",").append(f.price).append(",")
                                append(f.size).append(",").append(f.time).append("\n")
                            }
                        }
                        val intent=Intent(Intent.ACTION_SEND).apply {
                            type="text/csv";putExtra(Intent.EXTRA_TEXT,csv)
                        }
                        ctx.startActivity(Intent.createChooser(intent,"Export fills"))
                    }
                }){Text("Export CSV",fontSize=11.sp)}
            }
            Row(Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement=Arrangement.spacedBy(6.dp)) {
                listOf("All","Buy","Sell").forEach{t ->
                    FundsChip(t,filter==t){filter=t}
                }
            }
            OutlinedTextField(value=search,onValueChange={search=it.take(45)},
                label={Text("Search asset")},modifier=Modifier.fillMaxWidth(),singleLine=true,
                shape=RoundedCornerShape(9.dp))
            Text(filtered.size.toString()+" public fill records loaded",fontSize=11.sp,color=muted)
            filtered.forEach{f ->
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
            }
            if(filtered.isEmpty())Text("No matching records in the loaded period.",
                color=muted,fontSize=12.sp)
        }
    }
    if(alert.isNotEmpty())AlertDialog(onDismissRequest={alert=""},
        title={Text("HideDex")},text={Text(alert)},
        confirmButton={TextButton(onClick={alert=""}){Text("Close")}})
}

@Composable
private fun FundsActionTile(title:String,subtitle:String,deposit:Boolean,
    modifier:Modifier,onClick:()->Unit) {
    Row(modifier.clickable(onClick=onClick).padding(horizontal=10.dp,vertical=14.dp),
        verticalAlignment=Alignment.CenterVertically,
        horizontalArrangement=Arrangement.spacedBy(7.dp)) {
        Text(if(deposit)"↗" else "↘",fontSize=23.sp,
            modifier=Modifier.padding(5.dp))
        Column {
            Text(title,fontWeight=FontWeight.Black,fontSize=12.sp,maxLines=1)
            Text(subtitle,fontSize=10.sp,
                color=MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun FundsMetric(label:String,value:String,modifier:Modifier=Modifier) {
    Surface(modifier=modifier.heightIn(min=100.dp),
        shape=RoundedCornerShape(6.dp),
        border=BorderStroke(1.dp,MaterialTheme.colorScheme.outlineVariant)) {
        Column(Modifier.padding(11.dp),verticalArrangement=Arrangement.SpaceBetween) {
            Text(label,fontSize=10.sp,fontWeight=FontWeight.Bold,
                color=MaterialTheme.colorScheme.onSurfaceVariant,maxLines=2)
            Spacer(Modifier.height(12.dp))
            Text(value,fontSize=15.sp,fontWeight=FontWeight.Black,maxLines=1,
                overflow=TextOverflow.Ellipsis)
        }
    }
}
@Composable
private fun FundsChip(text:String,selected:Boolean,onClick:()->Unit) {
    Surface(modifier=Modifier.clickable(onClick=onClick),shape=RoundedCornerShape(6.dp),
        border=BorderStroke(1.dp,MaterialTheme.colorScheme.outlineVariant),
        color=if(selected)MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.surface) {
        Text(text,fontSize=11.sp,modifier=Modifier.padding(horizontal=12.dp,vertical=9.dp),
            color=if(selected)MaterialTheme.colorScheme.surface else MaterialTheme.colorScheme.onSurface)
    }
}
