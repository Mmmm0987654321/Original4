package com.hidedex.nativeapp

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import java.util.Locale
import kotlin.math.abs

private val PanelGreen=Color(0xFF17B99B)
private val PanelRed=Color(0xFFE64A59)
private val PanelBorder=Color(0xFF35373C)
private fun fmtTrade(n: Double)=if(n>=1000) String.format(Locale.US,"%,.2f",n) else String.format(Locale.US,"%.4f",n)
private fun fmtAmount(n:Double):String = when {
    n>=1000000 -> String.format(Locale.US,"$%.2fM",n/1000000)
    n>=1000 -> String.format(Locale.US,"$%.1fK",n/1000)
    else -> String.format(Locale.US,"$%.2f",n)
}

/** A native, read-only market execution desk; never pretends to sign real orders. */
@Composable
internal fun NativeTradeDesk() {
    var markets by remember { mutableStateOf<List<MarketApi.Market>>(emptyList()) }
    var asset by remember { mutableStateOf("ETH") }
    var book by remember { mutableStateOf<MarketApi.Book?>(null) }
    var error by remember { mutableStateOf("") }
    var picking by remember { mutableStateOf(false) }
    var orderType by remember { mutableStateOf("Market") }
    var leverage by remember { mutableIntStateOf(25) }
    var side by remember { mutableStateOf("LONG") }
    var amount by remember { mutableStateOf("") }
    var price by remember { mutableStateOf("") }
    var reduce by remember { mutableStateOf(false) }
    var tpSl by remember { mutableStateOf(false) }
    var takeProfit by remember { mutableStateOf("") }
    var stopLoss by remember { mutableStateOf("") }
    var orderInfo by remember { mutableStateOf(false) }
    val divider=MaterialTheme.colorScheme.outlineVariant
    val onSurface=MaterialTheme.colorScheme.onSurface
    val muted=MaterialTheme.colorScheme.onSurfaceVariant
    val rising=markets.firstOrNull { it.coin==asset }
    LaunchedEffect(Unit) {
        while(isActive) {
            try { markets=MarketApi.markets() } catch (e:Exception) { error="Market feed unavailable" }
            delay(30000)
        }
    }
    LaunchedEffect(asset) {
        while(isActive) {
            try { book=MarketApi.book(asset); error="" }
            catch(e:Exception) { error="Order book unavailable" }
            delay(8000)
        }
    }
    Column(Modifier.fillMaxWidth(), verticalArrangement=Arrangement.spacedBy(0.dp)) {
        Row(Modifier.fillMaxWidth().clickable { picking=true }.padding(horizontal=12.dp, vertical=11.dp),
            verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.SpaceBetween) {
            Column {
                Text("$asset ⌄",fontSize=20.sp,fontWeight=FontWeight.Bold)
                Text(leverage.toString()+"x Perp",fontSize=12.sp,color=muted)
            }
            Column(horizontalAlignment=Alignment.End) {
                Text(rising?.mark?.let(::fmtTrade) ?: "—",fontSize=17.sp,fontWeight=FontWeight.Bold)
                Text(rising?.changePercent?.let { String.format(Locale.US,"%+.2f%%",it) } ?: "—",
                    fontSize=12.sp,color=if((rising?.changePercent?:0.0)>=0) PanelGreen else PanelRed)
            }
        }
        HorizontalDivider(color=divider)
        Row(Modifier.fillMaxWidth().heightIn(min=470.dp)) {
            Column(Modifier.weight(0.58f).padding(start=8.dp,end=6.dp,top=10.dp),
                verticalArrangement=Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement=Arrangement.spacedBy(4.dp)) {
                    Box(Modifier.weight(1.2f)) {
                        var dropdown by remember { mutableStateOf(false) }
                        NativeDeskPicker(orderType+" ⌄",Modifier.fillMaxWidth()) { dropdown=true }
                        DropdownMenu(expanded=dropdown,onDismissRequest={dropdown=false}) {
                            listOf("Market","Limit","Stop").forEach { label ->
                                DropdownMenuItem(text={Text(label)},onClick={
                                    orderType=label; dropdown=false
                                })
                            }
                        }
                    }
                    Box(Modifier.weight(1f)) {
                        var dropdown by remember { mutableStateOf(false) }
                        NativeDeskPicker("Isolated ⌄",Modifier.fillMaxWidth()) { dropdown=true }
                        DropdownMenu(expanded=dropdown,onDismissRequest={dropdown=false}) {
                            DropdownMenuItem(text={Text("Isolated")},onClick={dropdown=false})
                            DropdownMenuItem(text={Text("Cross (not supported)")},enabled=false,onClick={})
                        }
                    }
                    Box(Modifier.weight(.85f)) {
                        var dropdown by remember { mutableStateOf(false) }
                        NativeDeskPicker("$leverage× ⌄",Modifier.fillMaxWidth()) { dropdown=true }
                        DropdownMenu(expanded=dropdown,onDismissRequest={dropdown=false}) {
                            listOf(1,2,3,5,10,20,25,50).forEach { v ->
                                DropdownMenuItem(text={Text("$v×")},onClick={leverage=v;dropdown=false})
                            }
                        }
                    }
                }
                Row(Modifier.fillMaxWidth().height(43.dp).background(MaterialTheme.colorScheme.surface,
                    RoundedCornerShape(7.dp)),verticalAlignment=Alignment.CenterVertically) {
                    listOf("LONG","SHORT").forEach { button ->
                        val active=side==button
                        Box(Modifier.weight(1f).fillMaxHeight()
                            .background(if(active) {
                                if(button=="LONG") PanelGreen else PanelRed
                            } else Color.Transparent,RoundedCornerShape(7.dp))
                            .clickable { side=button },contentAlignment=Alignment.Center) {
                            Text(button,fontWeight=FontWeight.Black,fontSize=13.sp,
                                color=if(active) Color.Black else onSurface)
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                    Text("Avail. to Trade",fontSize=11.sp,color=muted)
                    Text("— USDC",fontSize=11.sp,color=onSurface,fontWeight=FontWeight.Medium)
                }
                if(orderType!="Market") {
                    OutlinedTextField(
                        value=price,onValueChange={price=it.filter { c-> c.isDigit()||c=='.' }.take(14)},
                        placeholder={Text("Limit price",fontSize=11.sp)},singleLine=true,
                        modifier=Modifier.fillMaxWidth(),textStyle=LocalTextStyle.current.copy(fontSize=13.sp),
                        shape=RoundedCornerShape(7.dp))
                } else {
                    NativeDeskPicker("PRICE     Market Price",Modifier.fillMaxWidth()) {}
                }
                OutlinedTextField(
                    value=amount,onValueChange={amount=it.filter { c-> c.isDigit()||c=='.' }.take(14)},
                    placeholder={Text("SIZE (USDC)",fontSize=11.sp)},singleLine=true,
                    modifier=Modifier.fillMaxWidth(),textStyle=LocalTextStyle.current.copy(fontSize=13.sp),
                    shape=RoundedCornerShape(7.dp),trailingIcon={Text("USDC",fontSize=10.sp)})
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(3.dp)) {
                    listOf("10%","25%","50%","75%","100%").forEach { percent ->
                        Surface(shape=RoundedCornerShape(5.dp),border=BorderStroke(.7.dp,divider),
                            modifier=Modifier.weight(1f)) {
                            Text(percent,fontSize=9.sp,textAlign=TextAlign.Center,color=muted,
                                modifier=Modifier.padding(vertical=7.dp))
                        }
                    }
                }
                HorizontalDivider(color=divider)
                Row(verticalAlignment=Alignment.CenterVertically,
                    modifier=Modifier.clickable { reduce=!reduce }) {
                    Checkbox(checked=reduce,onCheckedChange={reduce=it},
                        modifier=Modifier.size(31.dp))
                    Text("Reduce Only",fontSize=11.sp)
                }
                Row(verticalAlignment=Alignment.CenterVertically,
                    modifier=Modifier.clickable { tpSl=!tpSl }) {
                    Checkbox(checked=tpSl,onCheckedChange={tpSl=it},modifier=Modifier.size(31.dp))
                    Text("Take Profit / Stop Loss",fontSize=11.sp)
                }
                if(tpSl) {
                    OutlinedTextField(value=takeProfit,
                        onValueChange={takeProfit=it.filter{c->c.isDigit()||c=='.'}.take(14)},
                        placeholder={Text("Take-profit price",fontSize=11.sp)},
                        modifier=Modifier.fillMaxWidth(),singleLine=true)
                    OutlinedTextField(value=stopLoss,
                        onValueChange={stopLoss=it.filter{c->c.isDigit()||c=='.'}.take(14)},
                        placeholder={Text("Stop-loss price",fontSize=11.sp)},
                        modifier=Modifier.fillMaxWidth(),singleLine=true)
                }
                Surface(shape=RoundedCornerShape(8.dp),border=BorderStroke(.8.dp,divider),
                    color=MaterialTheme.colorScheme.surface) {
                    Column(Modifier.fillMaxWidth().padding(10.dp),verticalArrangement=Arrangement.spacedBy(7.dp)) {
                        listOf("Liq. Price" to "N/A","Order Value" to
                            (amount.toDoubleOrNull()?.let(::fmtAmount) ?: "—"),
                            "Margin" to "N/A").forEach { (name,value) ->
                            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                                Text(name,color=muted,fontSize=10.sp)
                                Text(value,color=onSurface,fontSize=10.sp)
                            }
                        }
                    }
                }
                Button(onClick={orderInfo=true},modifier=Modifier.fillMaxWidth(),
                    colors=ButtonDefaults.buttonColors(containerColor=PanelGreen),
                    shape=RoundedCornerShape(8.dp)) {
                    Text("WALLET NOT CONNECTED",color=Color.Black,fontSize=11.sp,
                        fontWeight=FontWeight.Bold)
                }
            }
            VerticalDivider(color=divider)
            Column(Modifier.weight(.42f).padding(start=5.dp,end=5.dp,top=7.dp),
                verticalArrangement=Arrangement.spacedBy(2.dp)) {
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                    Text("PRICE",color=muted,fontSize=10.sp,fontWeight=FontWeight.Bold)
                    Text("Size $",color=muted,fontSize=10.sp,fontWeight=FontWeight.Bold)
                }
                HorizontalDivider(color=divider)
                repeat(9) { i ->
                    NativeBookRow(book?.asks?.getOrNull(8-i),PanelRed)
                }
                Box(Modifier.fillMaxWidth().padding(vertical=7.dp),contentAlignment=Alignment.Center) {
                    Text(rising?.mark?.let(::fmtTrade) ?: "—",color=PanelGreen,
                        fontSize=16.sp,fontWeight=FontWeight.Black)
                }
                repeat(9) { i ->
                    NativeBookRow(book?.bids?.getOrNull(i),PanelGreen)
                }
            }
        }
        if(error.isNotBlank()) Text(error,Modifier.padding(9.dp),color=PanelRed,fontSize=11.sp)
        HorizontalDivider(color=divider)
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(7.dp),
            horizontalArrangement=Arrangement.spacedBy(6.dp)) {
            listOf("BALANCES","POSITIONS","OPEN ORDERS").forEach { tab ->
                var selected by remember { mutableStateOf("POSITIONS") }
                // Informational until authenticated user account exists.
                Surface(border=BorderStroke(1.dp,divider),shape=RoundedCornerShape(8.dp),
                    color=MaterialTheme.colorScheme.surface) {
                    Text(tab,modifier=Modifier.padding(horizontal=12.dp,vertical=10.dp),
                        fontWeight=FontWeight.Bold,fontSize=12.sp)
                }
            }
        }
    }
    if(picking) AlertDialog(onDismissRequest={picking=false},
        title={Text("Select perpetual market")},
        text={Column(Modifier.heightIn(max=420.dp)) {
            markets.take(60).forEach { item ->
                Text(item.coin+"     "+fmtTrade(item.mark),
                    modifier=Modifier.fillMaxWidth().clickable { asset=item.coin;picking=false }
                        .padding(9.dp))
            }
        }},
        confirmButton={TextButton(onClick={picking=false}){Text("Close")}})
    if(orderInfo) AlertDialog(onDismissRequest={orderInfo=false},
        title={Text("Wallet signing required")},
        text={Text("This native app does not support wallet authentication or signed order submission yet. No trade was placed.")},
        confirmButton={TextButton(onClick={orderInfo=false}){Text("OK")}})
}

@Composable
private fun NativeDeskPicker(label:String,modifier:Modifier,onClick:()->Unit) {
    Surface(modifier=modifier.clickable(onClick=onClick),
        shape=RoundedCornerShape(7.dp),
        border=BorderStroke(.8.dp,MaterialTheme.colorScheme.outlineVariant),
        color=MaterialTheme.colorScheme.surface) {
        Text(label,modifier=Modifier.padding(horizontal=6.dp,vertical=11.dp),
            textAlign=TextAlign.Center,maxLines=1,fontSize=10.sp,fontWeight=FontWeight.SemiBold)
    }
}

@Composable
private fun NativeBookRow(level:MarketApi.Level?,color:Color) {
    Row(Modifier.fillMaxWidth().height(25.dp),horizontalArrangement=Arrangement.SpaceBetween,
        verticalAlignment=Alignment.CenterVertically) {
        Text(level?.price?.let(::fmtTrade) ?: "—",fontSize=10.sp,color=color,maxLines=1)
        Text(level?.size?.let(::fmtAmount) ?: "—",fontSize=10.sp,color=MaterialTheme.colorScheme.onSurface,maxLines=1)
    }
}
