---
title: "How to Choose Font Schemes for PowerPoint Presentations"
description: "Pick the right typography for your slides with OPF font schemes — choose from sans-serif, serif, and monospace options for headings and body text."
publishedAt: "2026-03-20"
tags: ["font-schemes", "typography", "api"]
---

## Overview

Font schemes control the typefaces used for headings and body text across your entire presentation. Browse the [font schemes](/font-schemes) to compare the heading and body pairing before choosing one.

## How Font Schemes Work

Set `design.fontScheme` in your OPF document. The API applies the font to all headings, body text, labels, and chart legends consistently.

```json
{
  "design": { "fontScheme": "aptos", "colorScheme": "slate-gray" },
  "slides": [{ "title": "Typography example" }]
}
```

## Available Font Schemes

### Sans-Serif (Modern, Clean)

| Slug | Font | Best for |
|------|------|----------|
| `aptos` | Aptos | Modern business, Microsoft ecosystem |
| `arial` | Arial | Universal compatibility |
| `calibri` | Calibri | Default corporate, familiar |
| `segoe-ui` | Segoe UI | Tech, SaaS, modern enterprise |
| `segoe-ui-light` | Segoe UI Light | Elegant tech, keynotes |
| `tahoma` | Tahoma | Compact, screen-optimized |
| `trebuchet-ms` | Trebuchet MS | Friendly, approachable |
| `verdana` | Verdana | Maximum readability at all sizes |
| `impact` | Impact | Bold headlines, minimal slides |
| `lucida-sans` | Lucida Sans | Clean, balanced |
| `grandview` | Grandview | Contemporary, distinctive |
| `seaford` | Seaford | Warm sans-serif, organic feel |
| `skeena` | Skeena | Humanist, editorial |
| `tenorite` | Tenorite | Crisp, modern |

### Serif (Traditional, Authoritative)

| Slug | Font | Best for |
|------|------|----------|
| `garamond` | Garamond | Elegant, editorial, luxury |
| `georgia` | Georgia | Screen-optimized serif, readable |
| `times-new-roman` | Times New Roman | Academic, legal, traditional |
| `constantia` | Constantia | Refined, professional reports |
| `bookman` | Bookman | Bold serif, marketing |
| `century-schoolbook` | Century Schoolbook | Educational, clear |
| `rockwell` | Rockwell | Strong, geometric serif |

### Monospace (Technical, Code)

| Slug | Font | Best for |
|------|------|----------|
| `consolas` | Consolas | Code samples, developer decks |
| `courier-new` | Courier New | Typewriter aesthetic, legal |

## Choosing the Right Font

### By Audience

| Audience | Recommended fonts |
|----------|------------------|
| Executives / board | `garamond`, `constantia`, `segoe-ui-light` |
| Engineering / dev | `consolas`, `segoe-ui`, `aptos` |
| Customers / sales | `calibri`, `trebuchet-ms`, `arial` |
| Creative / design | `skeena`, `seaford`, `grandview` |
| Academic / research | `times-new-roman`, `georgia`, `century-schoolbook` |

### By Presentation Style

| Style | Recommended fonts |
|-------|------------------|
| Minimal keynote | `segoe-ui-light`, `aptos` |
| Data-heavy report | `calibri`, `verdana`, `tahoma` |
| Brand pitch | `garamond`, `skeena` |
| Technical walkthrough | `consolas`, `segoe-ui` |

## Serif vs. Sans-Serif

- **Sans-serif** fonts (Arial, Calibri, Aptos) are easier to read on screens and work best for most presentation contexts.
- **Serif** fonts (Garamond, Georgia) convey authority and work well for executive communications and formal reports.
- **Monospace** fonts are best reserved for code snippets and technical content.

## International Font Support

Check the actual characters against the selected font faces. A Latin font name does not imply CJK or Arabic coverage. Use the [language reference](/languages) and the host's explicit font policy, then verify the result in the target application; fallback and shaping can differ.

## Next Steps

- Pair with [color schemes](/how-to/how-to-use-color-schemes-in-presentations) for full branding
- Use a [theme](/how-to/how-to-apply-themes-to-presentations) to set both at once
- Browse [all font schemes](/font-schemes) in the gallery
