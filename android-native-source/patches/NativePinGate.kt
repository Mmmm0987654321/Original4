package com.hidedex.nativeapp

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val PinBlue = Color(0xFF3B82F6)

/** Native PIN lock, unrelated to wallet signing. */
@Composable
internal fun NativePinGate(
    store: LocalPasswordStore,
    biometricSupported: Boolean,
    onUnlocked: () -> Unit,
    onBiometric: () -> Unit
) {
    var phase by remember { mutableStateOf(when {
        !store.hasPassword -> "create"
        store.hasPin -> "unlock"
        else -> "legacy"
    }) }
    var entered by remember { mutableStateOf("") }
    var firstPin by remember { mutableStateOf("") }
    var legacy by remember { mutableStateOf("") }
    var verifiedLegacy by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }

    fun submit(candidate: String) {
        if (!candidate.matches(Regex("[0-9]{4,6}"))) {
            error = "Enter 4 to 6 digits"; entered = ""; return
        }
        when (phase) {
            "unlock" -> {
                if (store.verifyPassword(candidate)) {
                    entered = ""; onUnlocked()
                } else {
                    val seconds = store.remainingPinLockoutSeconds()
                    error = if (seconds > 0) "Too many attempts. Try again in " + seconds + "s"
                            else "Wrong PIN. Try again."
                    entered = ""
                }
            }
            "create" -> { firstPin = candidate; entered = ""; phase = "confirm" }
            "confirm" -> {
                if (firstPin != candidate) {
                    error = "PINs do not match. Try again."
                    entered = ""; firstPin = ""; phase = "create"
                } else {
                    val ok = if (verifiedLegacy.isNotEmpty())
                        store.replaceLegacyPasswordWithPin(verifiedLegacy, candidate, firstPin)
                    else store.createPassword(candidate, firstPin)
                    if (ok) {
                        entered = ""; firstPin = ""; verifiedLegacy = ""; onUnlocked()
                    } else { error = "PIN could not be saved"; entered = "" }
                }
            }
        }
    }

    Column(
        modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text("HIDEDEX", fontSize = 25.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
        Spacer(Modifier.height(7.dp))
        Text("Private mobile access", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(24.dp))
        Text(when (phase) {
            "create" -> "Create your PIN"
            "confirm" -> "Confirm your PIN"
            "legacy" -> "Upgrade to numeric PIN"
            else -> "Enter your PIN"
        }, fontWeight = FontWeight.Bold, fontSize = 21.sp)
        Spacer(Modifier.height(6.dp))
        Text(when(phase) {
            "legacy" -> "Verify your previous password once"
            "create" -> "Choose 4 to 6 digits"
            "confirm" -> "Re-enter the same PIN"
            else -> "Unlock HideDex"
        }, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 13.sp)
        if (phase == "legacy") {
            Spacer(Modifier.height(16.dp))
            OutlinedTextField(
                value = legacy,
                onValueChange = { legacy = it.take(128); error = "" },
                label = { Text("Previous app password") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(12.dp))
            Button(
                onClick = {
                    if (store.verifyPassword(legacy)) {
                        verifiedLegacy = legacy
                        legacy = ""
                        phase = "create"
                        error = ""
                    } else error = "Incorrect previous password"
                },
                enabled = legacy.isNotEmpty(),
                modifier = Modifier.fillMaxWidth()
            ) { Text("Set numeric PIN") }
        } else {
            Spacer(Modifier.height(24.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(11.dp)) {
                repeat(6) { idx ->
                    Surface(
                        modifier = Modifier.size(13.dp),
                        shape = CircleShape,
                        color = if (idx < entered.length) PinBlue else MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.5.dp,
                            if (idx < entered.length) PinBlue else MaterialTheme.colorScheme.outline)
                    ) {}
                }
            }
            Spacer(Modifier.height(20.dp))
            listOf(listOf("1","2","3"), listOf("4","5","6"),
                listOf("7","8","9"), listOf("⌫","0","✓")).forEach { keys ->
                Row(horizontalArrangement = Arrangement.spacedBy(15.dp),
                    modifier = Modifier.padding(vertical = 3.dp)) {
                    keys.forEach { key ->
                        Surface(
                            modifier = Modifier.size(68.dp).clickable {
                                error = ""
                                when(key) {
                                    "⌫" -> entered = entered.dropLast(1)
                                    "✓" -> submit(entered)
                                    else -> if (entered.length < 6) {
                                        val next = entered + key
                                        entered = next
                                        if (next.length == 6) submit(next)
                                    }
                                }
                            },
                            shape = CircleShape,
                            color = if (key == "✓") PinBlue else MaterialTheme.colorScheme.surfaceVariant,
                            border = BorderStroke(.7.dp, if (key == "✓") PinBlue else MaterialTheme.colorScheme.outlineVariant)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(key, fontSize = if (key == "✓" || key == "⌫") 22.sp else 25.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = if (key == "✓") Color.White else MaterialTheme.colorScheme.onSurface)
                            }
                        }
                    }
                }
            }
            Text("Tap ✓ for a 4- or 5-digit PIN", modifier = Modifier.padding(top = 8.dp),
                fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (phase == "unlock" && biometricSupported) {
                Spacer(Modifier.height(10.dp))
                OutlinedButton(onClick = onBiometric, shape = RoundedCornerShape(13.dp)) {
                    Text("Use fingerprint")
                }
            }
        }
        if (error.isNotEmpty()) {
            Spacer(Modifier.height(10.dp))
            Text(error, fontSize = 13.sp, color = MaterialTheme.colorScheme.error,
                textAlign = TextAlign.Center)
        }
        Spacer(Modifier.height(17.dp))
        Text("App lock only. Never enter a wallet recovery phrase.",
            fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center)
    }
}
