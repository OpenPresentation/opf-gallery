---
title: "How to Choose the Right Slide Layout"
description: "Learn how to select the most effective slide layout for your content type — from title slides to data-heavy comparison views."
publishedAt: "2024-01-15"
readingTime: "5 min read"
tags: ["layouts", "design", "fundamentals"]
---

# How to Choose the Right Slide Layout

The layout you choose for a slide sets the stage for how your audience processes information. A mismatch — dense text on a visual-first template, or a single stat buried in a multi-column grid — can undermine even compelling content.

This guide walks through the core layout patterns and when to use each.

## The Title Slide

Use the title layout for:
- Opening and closing slides
- Section dividers in long decks
- High-impact statements that need breathing room

**Key principle:** One message, generous white space, strong typography. Resist the urge to add bullets.

## The Two-Column Layout

Two columns work best when you need to compare or contrast:

- Before vs. After
- Option A vs. Option B
- Problem vs. Solution

Keep both columns balanced in visual weight. If one column has text and the other has an image, ensure the image is roughly equivalent in height to the text block.

## The Full-Bleed Image Layout

Reserve this for emotional impact, not information delivery:

- Opening a section with a visual metaphor
- Reinforcing a key message with photography
- Breaking up a data-heavy deck

In OPF a full-bleed photo is not a layout: give the slide an image background (`design.background` with `"type": "image"`), and any layout, or none, sits on top of it.

**Overlay tip:** When placing text over an image, use a semi-transparent dark overlay (40–60% opacity) to ensure readability without fully obscuring the photo. In OPF that is the background's `overlay`, for example `{ "color": "dark1", "opacity": 0.5 }`.

## The Data Layout

Data slides have one job: make the number or trend impossible to miss.

1. **Lead with the insight**, not the chart title. Instead of "Revenue by Quarter," write "Q4 Revenue Grew 34% YoY."
2. **Remove chart junk.** Delete gridlines, unnecessary legends, and 3D effects.
3. **Annotate the key data point** directly on the chart with a callout or highlighted bar.

## The Agenda / List Layout

Use sparingly. Bullet-heavy slides are the most common presentation mistake.

When you do need a list:
- Keep it to 3–5 items maximum
- Use sentence fragments, not full sentences
- Consider animating bullets in to focus attention

## Choosing Between Them

Ask yourself: **what is the primary job of this slide?**

| Job | Layout |
|-----|--------|
| Introduce a topic | Title |
| Show a comparison | Two-column |
| Create emotion | Full-bleed image |
| Communicate a number | Data |
| Walk through steps | List (use sparingly) |

When in doubt, use less. A half-empty slide with one strong idea beats a cluttered slide that says everything and communicates nothing.

---

*Next: [How to Use Color to Guide Attention](/how-to/use-color-to-guide-attention)*
