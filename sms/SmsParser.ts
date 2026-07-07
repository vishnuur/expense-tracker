export type ParsedExpense = {
  amount: number;
  title: string;
};

// Known noise substrings to strip out of merchant codes before title-casing.
// These show up glued onto the merchant name with no separator (payment
// gateway/URL boilerplate, seller-account suffixes, etc). Extend this list
// as new SMS formats surface more of them — no regex changes needed.
const MERCHANT_NOISE_TOKENS = ["WWW", "SELLER"];

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Cleans up merchant codes like "WWWZEPTO6813754" -> "Zepto" or
// "AMAZONSELLER1234" -> "Amazon". Returns null if nothing meaningful is
// left after stripping noise/digits, so the caller can discard the SMS
// rather than show a blank/garbage title.
function normalizeMerchantTitle(raw: string): string | null {
  let value = raw.trim();

  for (const token of MERCHANT_NOISE_TOKENS) {
    value = value.replace(new RegExp(token, "gi"), "");
  }

  // Trailing digits are almost always a reference/transaction number
  // appended to the merchant code, not part of its name.
  value = value.replace(/\d+$/, "").trim();

  if (!value) return null;
  return toTitleCase(value);
}

function parseAmount(raw: string): number | null {
  const amount = parseFloat(raw.replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : null;
}

type SmsTemplateMatch = {
  amount: string;
  title: string;
};

type SmsTemplate = {
  name: string;
  pattern: RegExp;
  extract: (match: RegExpMatchArray) => SmsTemplateMatch | null;
};

// Each template targets one known bank SMS shape. To support a new format,
// add another entry here — parseSms() tries them in order and returns the
// first match, so no other code needs to change.
export const SMS_TEMPLATES: SmsTemplate[] = [
  {
    // "Sent Rs.37.00 From HDFC Bank A/C *6034 To Mr Ful Chan On 07/07/26 Ref ..."
    // Covers both a person's name ("Mr Ful Chan") and an ALL-CAPS merchant
    // name ("CARRY FRESH MART KAKKANAD") after "To".
    name: "sent-to",
    pattern:
      /Sent\s+Rs\.?\s*(\d[\d,]*(?:\.\d+)?)\s+From\s+.+?\s+To\s+(.+?)\s+On\s+\d/is,
    extract: (m) => ({ amount: m[1], title: m[2] }),
  },
  {
    // "Spent Rs.207 On HDFC Bank Card 3646 At WWWZEPTO6813754 On 2026-07-06:..."
    name: "spent-at",
    pattern:
      /Spent\s+Rs\.?\s*(\d[\d,]*(?:\.\d+)?)\s+On\s+.+?\s+At\s+(\S+)\s+On\s+\d/is,
    extract: (m) => ({ amount: m[1], title: m[2] }),
  },
];

// Parses a raw SMS body into { amount, title }, or null if it isn't a
// recognized payment message (or a title/amount can't be extracted
// confidently). Never throws — a malformed match just falls through to null.
export function parseSms(rawBody: string): ParsedExpense | null {
  const body = rawBody.trim();
  if (!body) return null;

  for (const template of SMS_TEMPLATES) {
    const match = body.match(template.pattern);
    if (!match) continue;

    const extracted = template.extract(match);
    if (!extracted) continue;

    const amount = parseAmount(extracted.amount);
    if (amount === null) continue;

    const title = normalizeMerchantTitle(extracted.title);
    if (!title) continue;

    return { amount, title };
  }

  return null;
}
