---
title: "How to Add Text Slides to PowerPoint Presentations"
description: "Use OPF to create adaptive text and column layouts with optional titles, cards and background images."
publishedAt: "2026-03-20"
tags: ["layouts", "text-slides", "api"]
---

## Overview

Text slides are the backbone of most presentations. OPF offers adaptive prose, two-column and grid layouts. Each uses typed content blocks, with slide design settings for alignment, cards and backgrounds.

## Text Layout Choices

| Layout | Description |
|--------|------------|
| `text` | Prose blocks that can sit side by side when short and stack when long |
| `two-column` | Two independent content regions |
| `pillars` | Parallel supporting points arranged in a grid |

Layout IDs express intent. Use slide design settings for alignment and cards, or a content group’s composition for a specific row or column arrangement.

## Example: Two-Column Comparison

Use this complete OPF document with the [complete authenticated API recipe](/how-to/how-to-generate-a-powerpoint-with-the-api), which saves the response bytes as a `.pptx` file.

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Product Comparison",
  "language": "en-US",
  "design": {
    "colorScheme": "slate-gray",
    "fontScheme": "segoe-ui"
  },
  "slides": [
    {
      "layout": "text",
      "title": "Plan Comparison",
      "blocks": [
        {
          "text": "Starter Plan\n\nUp to 100 presentations per month. Basic color schemes. Email support."
        },
        {
          "text": "Pro Plan\n\nUnlimited presentations. Custom themes and fonts. Priority support."
        }
      ]
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "text": {
          "name": "Text",
          "summary": "Prose. Several blocks sit side by side when short and stack when long.",
          "keywords": [
            "Text"
          ],
          "direction": "column",
          "regions": [
            {
              "name": "title"
            },
            {
              "name": "body",
              "accepts": [
                "text",
                "list",
                "quote",
                "code",
                "group"
              ],
              "role": "primary",
              "flow": "auto"
            }
          ],
          "description": "Explain one idea in continuous prose. Use paragraphs or flowing blocks for detail that needs to be read in sequence.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/text.svg"
          }
        }
      },
      "colorSchemes": {
        "slate-gray": {
          "name": "Slate Gray",
          "summary": "Neutral gray palette for understated executive communication.",
          "description": "A disciplined gray scale with strong neutral contrast. Use it when the content should feel calm, mature, and analytical.",
          "accent1": "#9E9E9E",
          "accent2": "#424242",
          "accent3": "#616161",
          "accent4": "#757575",
          "accent5": "#9E9E9E",
          "accent6": "#212121",
          "dark1": "#000000",
          "dark2": "#1B1B1B",
          "light1": "#FFFFFF",
          "light2": "#F8F8F8",
          "hyperlink": "#212121",
          "followedHyperlink": "#424242",
          "keywords": [
            "neutral",
            "minimal",
            "mature",
            "analytical",
            "restrained"
          ]
        }
      },
      "fontSchemes": {
        "segoe-ui": {
          "name": "Segoe UI",
          "major": "Segoe UI Semibold",
          "minor": "Segoe UI",
          "type": "sans-serif",
          "app": "powerpoint",
          "scriptGroup": "latin",
          "languages": [],
          "textSample": "Modern interface font",
          "description": "Segoe UI is a sans serif OPF font scheme for Latin presentations, using Segoe UI Semibold for headings with Segoe UI for body text."
        }
      }
    }
  }
}
```

## Example: Single-Column with Background Image

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Our Mission",
  "language": "en-US",
  "slides": [
    {
      "layout": "text",
      "title": "Our Mission",
      "text": "We believe every team deserves beautiful presentations without spending hours in PowerPoint.",
      "design": {
        "background": {
          "type": "image",
          "src": "https://example.com/team-photo.jpg"
        },
        "align": "center"
      }
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "text": {
          "name": "Text",
          "summary": "Prose. Several blocks sit side by side when short and stack when long.",
          "keywords": [
            "Text"
          ],
          "direction": "column",
          "regions": [
            {
              "name": "title"
            },
            {
              "name": "body",
              "accepts": [
                "text",
                "list",
                "quote",
                "code",
                "group"
              ],
              "role": "primary",
              "flow": "auto"
            }
          ],
          "description": "Explain one idea in continuous prose. Use paragraphs or flowing blocks for detail that needs to be read in sequence.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/text.svg"
          }
        }
      }
    }
  }
}
```

## When to Use Each Layout

- **1x layouts** — mission statements, key quotes, single talking points
- **2x layouts** — comparisons, before/after, pros and cons
- **3x layouts** — three pillars, feature breakdowns, process steps

## Tips for Better Text Slides

1. **Keep text short.** Each block should be 2-3 sentences max. Slides are not documents.
2. **Use headings.** A clear heading per column helps the audience scan.
3. **Pair with color schemes.** The right color scheme keeps text readable and on-brand.

## Next Steps

- Add data with [KPI number slides](/how-to/how-to-build-kpi-and-number-slides)
- Style with [color schemes](/how-to/how-to-use-color-schemes-in-presentations)
- Browse [all text layouts](/layouts) in the gallery
