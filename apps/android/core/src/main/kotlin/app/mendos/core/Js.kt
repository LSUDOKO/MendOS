package app.mendos.core

import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.math.abs

// JavaScript-compatible helpers so the Kotlin port gives byte-identical results to the TypeScript core.

/** JS `\s`: Unicode whitespace (java.util.regex `\s` is ASCII only). */
private const val WS = "\\t\\n\\u000B\\f\\r \\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000\\uFEFF"
private const val WORD = "A-Za-z0-9_"

/** JS non-unicode `/i` Canonicalize: toUpperCase, but never folds a non-ASCII char onto ASCII. */
private fun canon(c: Char): Char {
    val u = c.uppercase()
    return if (u.length != 1 || (c.code >= 128 && u[0].code < 128)) c else u[0]
}

private fun caseVariants(c: Char, ignoreCase: Boolean): List<Char> =
    if (!ignoreCase) listOf(c) else listOf(c, c.lowercaseChar(), c.uppercaseChar()).distinct().filter { canon(it) == canon(c) }

private fun classChar(c: Char) = if (c in "\\[]^-&") "\\$c" else c.toString()

/**
 * Compiles a JavaScript regex source (flags: optional `i`, no `u`/`m`/`s`) into an engine-neutral Java pattern.
 * `\s \d \w \b . ^ $` and case-insensitivity are spelled out explicitly, so the JVM and Android's ICU engine
 * both match exactly what V8 matches. Only the syntax used in this package is supported; anything else throws.
 */
internal fun jsRegex(src: String, ignoreCase: Boolean = false): Regex {
    val out = StringBuilder()
    var inClass = false
    var i = 0
    while (i < src.length) {
        val c = src[i]
        if (inClass) {
            when {
                c == ']' -> { out.append(']'); inClass = false }
                c == '\\' -> {
                    val e = src[++i]
                    out.append(
                        when (e) {
                            's' -> WS; 'd' -> "0-9"; 'w' -> WORD
                            else -> require(!e.isLetterOrDigit()) { "unsupported escape \\$e" }.let { classChar(e) }
                        },
                    )
                }
                i + 2 < src.length && src[i + 1] == '-' && src[i + 2] != ']' -> {
                    val hi = src[i + 2]
                    out.append(classChar(c)).append('-').append(classChar(hi))
                    if (ignoreCase && c.isLetter()) {
                        require(c.code < 128 && hi.code < 128 && c.isLowerCase() == hi.isLowerCase()) { "unsupported range $c-$hi" }
                        out.append(if (c.isLowerCase()) "${c.uppercaseChar()}-${hi.uppercaseChar()}" else "${c.lowercaseChar()}-${hi.lowercaseChar()}")
                    }
                    i += 2
                }
                c == '^' && src[i - 1] == '[' -> out.append('^')
                else -> caseVariants(c, ignoreCase).forEach { out.append(classChar(it)) }
            }
        } else {
            when (c) {
                '[' -> { out.append('['); inClass = true }
                '\\' -> {
                    val e = src[++i]
                    out.append(
                        when (e) {
                            's' -> "[$WS]"; 'd' -> "[0-9]"; 'w' -> "[$WORD]"
                            'b' -> "(?:(?<=[$WORD])(?![$WORD])|(?<![$WORD])(?=[$WORD]))"
                            else -> require(!e.isLetterOrDigit()) { "unsupported escape \\$e" }.let { "\\$e" }
                        },
                    )
                }
                '.' -> out.append("[^\\n\\r\\u2028\\u2029]")
                '^' -> out.append("\\A")
                '$' -> out.append("\\z")
                else -> if (c.isLetter()) {
                    val v = caseVariants(c, ignoreCase)
                    out.append(if (v.size == 1) c.toString() else v.joinToString("", "[", "]"))
                } else out.append(c)
            }
        }
        i++
    }
    return Regex(out.toString())
}

/** JS `Number.prototype.toFixed(2)` for finite values below 1e21: rounds the exact binary value, ties away from zero. */
internal fun toFixed2(x: Double): String =
    (if (x < 0) "-" else "") + BigDecimal(abs(x)).setScale(2, RoundingMode.HALF_UP).toPlainString()
