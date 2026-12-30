---
title: "How to Create Title Slides with OPF"
description: "Learn how to generate professional title slides programmatically using OPF layouts — including centered and left-aligned headings, subtitles and images."
publishedAt: "2026-03-20"
tags: ["layouts", "title-slides", "api"]
---

## Overview

Title slides set the tone for your entire presentation. OPF’s `cover` layout pairs a heading and subtitle with an optional picture. Design settings let you align the heading and choose a background.

## Available Title Layouts

| Layout slug | Description |
|-------------|------------|
| `cover` | Opening title and subtitle, with an optional picture in the media region |
| `section` | A section heading with an optional subtitle |

Use `design.title.align` to choose `start` (left in a left-to-right deck) or centered headings. A title over a full-slide photo uses an image background rather than a separate layout variant.

## Basic Title Slide

The simplest title slide uses `cover` with a heading and subheading:

Use this complete OPF document with the [complete authenticated API recipe](/how-to/how-to-generate-a-powerpoint-with-the-api), which saves the response bytes as a `.pptx` file.

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Company Overview",
  "language": "en-US",
  "design": {
    "colorScheme": "burnt-orange",
    "fontScheme": "aptos"
  },
  "slides": [
    {
      "layout": "cover",
      "title": "Company Overview",
      "subtitle": "Annual Strategy Meeting — March 2026",
      "design": {
        "title": {
          "align": "center"
        }
      }
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "cover": {
          "name": "Cover",
          "summary": "The opening slide: title, subtitle and an optional picture.",
          "keywords": [
            "Openers and closers"
          ],
          "design": {
            "title": {
              "align": "start",
              "rule": "above"
            },
            "align": "start"
          },
          "direction": "row",
          "regions": [
            {
              "name": "title",
              "anchor": {
                "y": "bottom"
              }
            },
            {
              "name": "media",
              "accepts": [
                "image",
                "video"
              ],
              "role": "media",
              "max": 1,
              "bleed": true
            }
          ],
          "description": "Open a presentation with its subject and a short introduction. Add a picture when it helps establish the context.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/cover.svg"
          }
        }
      },
      "colorSchemes": {
        "burnt-orange": {
          "name": "Burnt Orange",
          "summary": "Warm orange and red accents for energetic commercial decks.",
          "description": "A warm, high-contrast palette built around burnt orange, red, navy, and gold. It feels active without losing structure.",
          "accent1": "#F77F00",
          "accent2": "#D62828",
          "accent3": "#003049",
          "accent4": "#FCBF49",
          "accent5": "#EAE2B7",
          "accent6": "#BFBFBF",
          "dark1": "#000000",
          "dark2": "#341B00",
          "light1": "#FFFFFF",
          "light2": "#FFFBF7",
          "hyperlink": "#003049",
          "followedHyperlink": "#D62828",
          "keywords": [
            "warm",
            "energetic",
            "approachable",
            "commercial",
            "attention-grabbing"
          ]
        }
      },
      "fontSchemes": {
        "aptos": {
          "name": "Aptos",
          "type": "sans-serif",
          "app": "powerpoint",
          "scriptGroup": "latin",
          "languages": [],
          "textSample": "Modern clean design",
          "description": "Aptos is a sans serif OPF font scheme for Latin presentations, using Aptos Display for headings with Aptos for body text.",
          "heading": "Aptos Display",
          "body": "Aptos"
        }
      }
    }
  }
}
```

## Adding a Background Image

Give the slide an image background (`design.background`) to put a photo behind your title text. Choose a readable title color for the image:

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Product Launch 2026",
  "language": "en-US",
  "slides": [
    {
      "layout": "cover",
      "title": "Product Launch 2026",
      "subtitle": "Redefining what's possible",
      "design": {
        "background": "https://example.com/hero-image.jpg",
        "title": {
          "align": "center"
        }
      }
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "cover": {
          "name": "Cover",
          "summary": "The opening slide: title, subtitle and an optional picture.",
          "keywords": [
            "Openers and closers"
          ],
          "design": {
            "title": {
              "align": "start",
              "rule": "above"
            },
            "align": "start"
          },
          "direction": "row",
          "regions": [
            {
              "name": "title",
              "anchor": {
                "y": "bottom"
              }
            },
            {
              "name": "media",
              "accepts": [
                "image",
                "video"
              ],
              "role": "media",
              "max": 1,
              "bleed": true
            }
          ],
          "description": "Open a presentation with its subject and a short introduction. Add a picture when it helps establish the context.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/cover.svg"
          }
        }
      }
    }
  }
}
```

Choose an image and title color with enough contrast to keep the heading readable.

## Title Design Overrides

A slide’s `design` can override its layout’s heading alignment. This example keeps the `cover` layout and places the title at the start: on the left in a left-to-right deck, on the right in a right-to-left one.

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Quarterly Revenue Report",
  "language": "en-US",
  "slides": [
    {
      "layout": "cover",
      "title": "Quarterly Revenue Report",
      "subtitle": "Q1 2026 Results",
      "design": {
        "title": { "align": "start" }
      }
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "cover": {
          "name": "Cover",
          "summary": "The opening slide: title, subtitle and an optional picture.",
          "keywords": [
            "Openers and closers"
          ],
          "design": {
            "title": { "align": "start", "rule": "above" },
            "align": "start"
          },
          "direction": "row",
          "regions": [
            {
              "name": "title",
              "anchor": { "y": "bottom" }
            },
            {
              "name": "media",
              "accepts": [
                "image",
                "video"
              ],
              "role": "media",
              "max": 1,
              "bleed": true
            }
          ],
          "description": "Open a presentation with its subject and a short introduction. Add a picture when it helps establish the context.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/cover.svg"
          }
        }
      }
    }
  }
}
```

## Choosing Left vs. Center Alignment

- **Left-aligned** (`cover`) works best for business and corporate presentations where the eye naturally starts at the left margin.
- **Centered** (`cover`) feels more polished for keynotes, product launches, and creative decks.

Both support the same content fields — only the visual positioning changes.

## Next Steps

- Pair your title slide with a [narrative structure](/how-to/how-to-use-narrative-structures) for a complete story arc
- Browse [color schemes](/colors) to match your brand
- Explore [all layouts](/layouts) in the gallery
