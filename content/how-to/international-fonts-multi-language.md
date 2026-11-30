---
title: "International Fonts and Multi-Language Support in PowerPoint"
description: "Handle CJK, Arabic, Devanagari, and other non-Latin scripts in PowerPoint — covering font selection, text direction, and layout considerations."
publishedAt: "2024-03-13"
readingTime: "5 min read"
tags: ["typography", "internationalization", "fonts"]
---

# International Fonts and Multi-Language Support in PowerPoint

Global presentations often include multiple languages, scripts, and writing systems. Getting this right means choosing fonts with proper glyph coverage, handling bidirectional text, and designing layouts that accommodate varying text lengths.

## Script Categories and Font Requirements

### Latin Extended

Languages like Turkish, Vietnamese, Polish, and Icelandic use Latin characters with diacritical marks (ğ, ñ, ř, ø). Most modern fonts support these, but always verify.

**Safe choices:** Noto Sans, Roboto, Open Sans, Source Sans Pro — all have extensive Latin Extended coverage.

### CJK (Chinese, Japanese, Korean)

These scripts require thousands of glyphs and fundamentally different character widths.

**Key considerations:**
- CJK characters are full-width (square) while Latin characters are half-width
- Line breaking rules differ — CJK text can break at almost any character, but certain characters can't start or end a line
- Vertical text layout is traditional in some contexts

**Recommended fonts:**
- **Noto Sans CJK** (Google) — Covers Simplified Chinese, Traditional Chinese, Japanese, and Korean
- **Source Han Sans** (Adobe) — Same glyphs as Noto Sans CJK, different name
- **Microsoft YaHei** (Simplified Chinese), **Meiryo** (Japanese), **Malgun Gothic** (Korean) — System fonts

### Arabic and Hebrew (RTL Scripts)

Right-to-left scripts require special handling:

- Text flows right to left, but numbers remain left to right (bidirectional)
- Arabic characters change shape based on position (initial, medial, final, isolated)
- PowerPoint supports RTL paragraph direction, but mixing LTR and RTL on one slide requires care

**Recommended fonts:** Noto Sans Arabic, Sakkal Majalla, Traditional Arabic, David (Hebrew)

### Devanagari, Tamil, and Other Indic Scripts

Complex scripts with conjunct characters, vowel marks above and below the baseline, and variable character widths.

**Recommended fonts:** Noto Sans Devanagari, Mangal, Aparajita

### Cyrillic

Russian, Ukrainian, Bulgarian, and other Slavic languages using Cyrillic script.

**Most Latin fonts with Cyrillic support work well:** Roboto, Open Sans, PT Sans, Noto Sans — all have strong Cyrillic coverage.

## The Noto Font Family

Google's Noto ("No Tofu") font family is designed to cover every Unicode script. "Tofu" refers to the empty rectangles (□) that appear when a font doesn't have a glyph for a character.

**Why Noto is the best default for multilingual presentations:**
- Covers 1,000+ languages and 150+ scripts
- Consistent visual style across all scripts
- Available in multiple weights (Thin through Black)
- Free and open source
- Sans-serif and serif variants available

## Handling Mixed-Language Slides

### Font Fallback

When a slide contains multiple scripts, PowerPoint uses font fallback — if the primary font doesn't have a glyph, it substitutes from a fallback font.

**Best practice:** Choose faces that cover the actual scripts used, such as the corresponding script-specific Noto families. A single Noto Sans face does not cover every script. Uncontrolled fallback can create mismatched sizing and style.

### Text Length Variation

The same message varies dramatically in length across languages:

| Language | "Settings" | Relative Length |
|----------|-----------|-----------------|
| English | Settings | 1.0x |
| German | Einstellungen | 1.6x |
| French | Paramètres | 1.2x |
| Japanese | 設定 | 0.3x |
| Arabic | الإعدادات | 1.1x |

**Design implications:**
- Allow 30–50% extra space for text containers that will be translated
- Use flexible layouts that adapt to content length
- Avoid fixed-width buttons or labels with text
- Test with the longest expected translation

### Bidirectional Layouts

When mixing RTL and LTR content:

- Set paragraph direction explicitly (Home → Paragraph → Text Direction)
- Keep RTL and LTR text in separate text boxes when possible
- Be careful with bullet points — they should appear on the correct side for the text direction
- Numbers in Arabic text remain LTR; PowerPoint handles this automatically

## Practical Guidelines

### Font Selection Checklist

1. **Identify all scripts** in your presentation
2. **Choose a primary font family** that covers all needed scripts (Noto Sans is the safest)
3. **Verify glyph coverage** — type sample text in each language and check for tofu (□)
4. **Set fallback fonts** in the slide master theme
5. **Test on the target system** — fonts available on your machine may not be on the audience's

### Slide Master Configuration

Configure language-specific fonts in the slide master:

- **Heading font (Latin):** Your brand font
- **Body font (Latin):** Your readable body font
- **Complex script font:** Set to a font with appropriate glyph coverage
- **East Asian font:** Set to a CJK-compatible font

### Embedding Considerations

- CJK fonts are large (10–20 MB per font) — embedding significantly increases file size
- Consider embedding only the characters used ("subset embedding") to reduce size
- System fonts don't need embedding on matching platforms

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Using a Latin-only face for multilingual content | Choose faces covering the actual scripts and verify the text |
| Not testing with actual translated text | Verify glyph coverage and text length before presenting |
| Ignoring RTL text direction | Set paragraph direction explicitly for Arabic/Hebrew |
| Assuming text length is constant across languages | Allow 30–50% extra space for translations |
| Embedding full CJK fonts (huge file size) | Use subset embedding or system fonts |

---

*Next: [Type Hierarchy and Sizing for Presentations](/how-to/type-hierarchy-sizing-presentations)*
