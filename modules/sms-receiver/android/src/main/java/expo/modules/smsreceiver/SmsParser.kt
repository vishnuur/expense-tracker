package expo.modules.smsreceiver

data class ParsedExpense(val amount: Double, val title: String)

// Native mirror of sms/SmsParser.ts (the JS/TypeScript copy in the app).
// Duplicated on purpose: this receiver must keep working even when the
// app's JS/React runtime isn't running (app fully killed), so detection
// can't depend on it. Keep both copies in sync when adding new SMS
// templates or normalization rules.
object SmsParser {
  private val MERCHANT_NOISE_TOKENS = listOf("WWW", "SELLER")

  private data class Template(val pattern: Regex, val amountGroup: Int, val titleGroup: Int)

  private val templates = listOf(
    // "Sent Rs.37.00 From HDFC Bank A/C *6034 To Mr Ful Chan On 07/07/26 Ref ..."
    // Covers both a person's name and an ALL-CAPS merchant name after "To".
    Template(
      Regex(
        """Sent\s+Rs\.?\s*(\d[\d,]*(?:\.\d+)?)\s+From\s+.+?\s+To\s+(.+?)\s+On\s+\d""",
        setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
      ),
      amountGroup = 1,
      titleGroup = 2
    ),
    // "Spent Rs.207 On HDFC Bank Card 3646 At WWWZEPTO6813754 On 2026-07-06:..."
    Template(
      Regex(
        """Spent\s+Rs\.?\s*(\d[\d,]*(?:\.\d+)?)\s+On\s+.+?\s+At\s+(\S+)\s+On\s+\d""",
        setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL)
      ),
      amountGroup = 1,
      titleGroup = 2
    )
  )

  fun parse(rawBody: String): ParsedExpense? {
    val body = rawBody.trim()
    if (body.isEmpty()) return null

    for (template in templates) {
      val match = template.pattern.find(body) ?: continue
      val amountRaw = match.groupValues.getOrNull(template.amountGroup) ?: continue
      val titleRaw = match.groupValues.getOrNull(template.titleGroup) ?: continue

      val amount = amountRaw.replace(",", "").toDoubleOrNull() ?: continue
      val title = normalizeMerchantTitle(titleRaw) ?: continue

      return ParsedExpense(amount, title)
    }

    return null
  }

  // Cleans up merchant codes like "WWWZEPTO6813754" -> "Zepto" or
  // "AMAZONSELLER1234" -> "Amazon". Returns null if nothing meaningful is
  // left, so the caller can discard the SMS.
  private fun normalizeMerchantTitle(raw: String): String? {
    var value = raw.trim()

    for (token in MERCHANT_NOISE_TOKENS) {
      value = value.replace(Regex(token, RegexOption.IGNORE_CASE), "")
    }

    // Trailing digits are almost always a reference/transaction number.
    value = value.replace(Regex("""\d+$"""), "").trim()

    if (value.isEmpty()) return null
    return toTitleCase(value)
  }

  private fun toTitleCase(input: String): String {
    return input.lowercase()
      .split(Regex("""\s+"""))
      .filter { it.isNotEmpty() }
      .joinToString(" ") { word -> word.replaceFirstChar { it.uppercase() } }
  }
}
