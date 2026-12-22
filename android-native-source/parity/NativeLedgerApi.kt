package com.hidedex.nativeapp

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

/** Read-only native ledger equivalent of website's non-funding history adapter. */
internal object NativeLedgerApi {
    data class Entry(
        val kind:String, val label:String, val direction:String,
        val time:Long, val amount:Double?, val asset:String,
        val hash:String?, val from:String?, val to:String?,
        val fee:Double?, val sourceType:String
    )
    suspend fun load(address:String, startMs:Long, endMs:Long):List<Entry> =
        withContext(Dispatchers.IO) {
            require(address.matches(Regex("0x[0-9a-fA-F]{40}")))
            require(startMs>=0 && endMs>startMs)
            val req=JSONObject()
                .put("type","userNonFundingLedgerUpdates")
                .put("user",address)
                .put("startTime",startMs)
                .put("endTime",endMs)
            val c=(URL("https://api.hyperliquid.xyz/info").openConnection()
                as HttpURLConnection).apply {
                requestMethod="POST"
                doOutput=true
                connectTimeout=11000
                readTimeout=15000
                setRequestProperty("Content-Type","application/json")
                setRequestProperty("Accept","application/json")
            }
            try {
                c.outputStream.use{it.write(req.toString().toByteArray(Charsets.UTF_8))}
                if(c.responseCode !in 200..299) throw IllegalStateException("Ledger HTTP error")
                val buffer=ByteArray(8192)
                val out=ByteArrayOutputStream()
                c.inputStream.use{input ->
                    while(true) {
                        val read=input.read(buffer)
                        if(read<0)break
                        if(out.size()+read>2_000_000)throw IllegalStateException("Ledger response too large")
                        out.write(buffer,0,read)
                    }
                }
                val data=JSONArray(out.toString("UTF-8"))
                buildList {
                    for(i in 0 until minOf(data.length(),600)) {
                        val event=data.optJSONObject(i)?:continue
                        val delta=event.optJSONObject("delta")?:continue
                        val type=delta.optString("type")
                        val time=event.optLong("time",0L)
                        if(time<=0)continue
                        var kind:String
                        var label:String
                        var direction="INTERNAL"
                        var amount:Double?
                        var asset="USDC"
                        var from:String?=null
                        var to:String?=null
                        when(type) {
                            "deposit" -> {
                                kind="DEPOSIT"; label="Deposit";direction="IN"
                                amount=delta.optString("usdc").toDoubleOrNull()
                            }
                            "withdraw","withdrawal" -> {
                                kind="WITHDRAWAL"; label="Withdrawal";direction="OUT"
                                amount=delta.optString("usdc").toDoubleOrNull()
                                to=delta.optString("destination").takeIf {
                                    it.matches(Regex("0x[0-9a-fA-F]{40}"))
                                }
                            }
                            "internalTransfer","spotTransfer","send","accountClassTransfer",
                            "subAccountTransfer" -> {
                                kind="TRANSFER"
                                label=when(type) {
                                    "spotTransfer"->"Spot transfer"
                                    "send"->"Asset transfer"
                                    "accountClassTransfer"->"Spot / Perp transfer"
                                    "subAccountTransfer"->"Sub-account transfer"
                                    else->"Internal transfer"
                                }
                                asset=if(type=="spotTransfer"||type=="send")
                                    delta.optString("token","USDC") else "USDC"
                                amount=delta.optString(if(type=="spotTransfer"||type=="send")
                                    "amount" else "usdc").toDoubleOrNull()
                                from=delta.optString("user").takeIf {
                                    it.matches(Regex("0x[0-9a-fA-F]{40}"))
                                }
                                to=delta.optString("destination").takeIf {
                                    it.matches(Regex("0x[0-9a-fA-F]{40}"))
                                }
                                direction=when {
                                    from?.equals(address,true)==true &&
                                      to?.equals(address,true)!=true -> "OUT"
                                    to?.equals(address,true)==true &&
                                      from?.equals(address,true)!=true -> "IN"
                                    else -> "INTERNAL"
                                }
                            }
                            else -> continue
                        }
                        val hash=event.optString("hash").takeIf {
                            it.matches(Regex("0x[0-9a-fA-F]{64}"))
                        }
                        add(Entry(kind,label,direction,time,amount,asset,hash,from,to,
                            delta.optString("fee").toDoubleOrNull(),type))
                    }
                }.sortedWith(compareByDescending<Entry>{it.time}
                    .thenBy{it.hash?:""})
            } finally {c.disconnect()}
        }
}
