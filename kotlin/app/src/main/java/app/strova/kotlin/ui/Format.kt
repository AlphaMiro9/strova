package app.strova.kotlin.ui

import java.util.Locale

/** 3725 → "1:02:05" */
fun fmt(sec: Long): String {
    if (sec <= 0) return "0:00"
    val h = sec / 3600; val m = sec % 3600 / 60; val s = sec % 60
    return if (h > 0) String.format(Locale.ROOT, "%d:%02d:%02d", h, m, s) else String.format(Locale.ROOT, "%d:%02d", m, s)
}

/** 1534000 → "1,5 Mio." */
fun num(n: Long): String {
    if (n < 0) return ""
    fun one(x: Double) = String.format(Locale.GERMANY, "%.1f", x).removeSuffix(",0")
    return when {
        n >= 1_000_000_000 -> one(n / 1e9) + " Mrd."
        n >= 1_000_000 -> one(n / 1e6) + " Mio."
        n >= 1_000 -> (n / 1000).toString() + " Tsd."
        else -> n.toString()
    }
}

fun ago(ms: Long): String {
    if (ms <= 0) return ""
    val s = (System.currentTimeMillis() - ms) / 1000
    val units = listOf(31536000L to ("Jahr" to "Jahren"), 2592000L to ("Monat" to "Monaten"), 604800L to ("Woche" to "Wochen"),
        86400L to ("Tag" to "Tagen"), 3600L to ("Stunde" to "Stunden"), 60L to ("Minute" to "Minuten"))
    for ((sec, names) in units) { val v = s / sec; if (v >= 1) return "vor $v ${if (v == 1L) names.first else names.second}" }
    return "gerade eben"
}

/** YouTube's "3 days ago" → "vor 3 Tagen" (the extractor already asks for German, this is the safety net). */
fun germanDate(s: String): String {
    Regex("""^(\d{4})-(\d{2})-(\d{2})""").find(s)?.let { d -> return "${d.groupValues[3]}.${d.groupValues[2]}.${d.groupValues[1]}" }
    val m = Regex("(\\d+) (second|minute|hour|day|week|month|year)s? ago").find(s) ?: return s.replace("Streamed ", "Gestreamt ")
    val n = m.groupValues[1].toInt()
    val map = mapOf("second" to ("Sekunde" to "Sekunden"), "minute" to ("Minute" to "Minuten"), "hour" to ("Stunde" to "Stunden"),
        "day" to ("Tag" to "Tagen"), "week" to ("Woche" to "Wochen"), "month" to ("Monat" to "Monaten"), "year" to ("Jahr" to "Jahren"))[m.groupValues[2]]!!
    return s.replace(m.value, "vor $n ${if (n == 1) map.first else map.second}")
}

/** Android 8 lacks newer emojis (shown as boxes) – show older look-alikes there; stored values stay unchanged. */
fun em(s: String): String = if (android.os.Build.VERSION.SDK_INT >= 28) s
    else s.replace("🥹", "😢").replace("🤍", "♡").replace("🫶", "❤️").replace("🫠", "😵")
