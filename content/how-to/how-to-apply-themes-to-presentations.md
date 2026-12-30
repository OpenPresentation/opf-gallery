---
title: "How to Apply Themes to PowerPoint Presentations"
description: "Use OPF themes to apply a complete visual identity — color scheme, font scheme, and background style — in a single parameter."
publishedAt: "2026-03-20"
tags: ["themes", "branding", "api"]
---

## Overview

A theme bundles a color scheme, font scheme, and background style into one preset. Instead of configuring each visual element separately, set a single `theme` parameter and get a polished, cohesive presentation.

## Available Themes

| Theme slug | Color scheme | Font | Background | Best for |
|------------|-------------|------|-----------|----------|
| `studio` | Studio | Figtree | Warm off-white | Team updates, project proposals |
| `night` | Night | Red Hat Display and Red Hat Text | Charcoal | Conference talks, large screens |
| `gazette` | Gazette | Lora and Figtree | Paper cream | Research briefings, long-form reports |
| `minimal` | Cool Horizon | Aptos | Dark | Clean tech decks, modern SaaS |
| `classic` | Cool Horizon | Tenorite | Light | Corporate reports, board decks |
| `bold` | Burnt Orange | Impact | Light | Sales pitches, marketing |

## Using a Theme

Set `design.theme`, and optionally `design.variant`, in the document you send:

Use this complete OPF document with the [complete authenticated API recipe](/how-to/how-to-generate-a-powerpoint-with-the-api), which saves the response bytes as a `.pptx` file.

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Product Launch",
  "language": "en-US",
  "design": {
    "theme": "classic",
    "variant": "dark1"
  },
  "slides": [
    {
      "layout": "cover",
      "title": "Introducing the project",
      "subtitle": "PowerPoint generation for developers",
      "design": {
        "title": {
          "align": "center"
        }
      }
    },
    {
      "layout": "list",
      "title": "Why Developers Love It",
      "blocks": [
        {
          "list": [
            {
              "text": "One API Call",
              "description": "Generate a full .pptx in seconds"
            }
          ]
        },
        {
          "list": [
            {
              "text": "Native Output",
              "description": "Real PowerPoint files, fully editable"
            }
          ]
        },
        {
          "list": [
            {
              "text": "No Design Needed",
              "description": "Themes handle the visual design for you"
            }
          ]
        }
      ],
      "design": {
        "title": {
          "align": "center"
        },
        "align": "center"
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
        },
        "list": {
          "name": "List",
          "summary": "Bulleted or numbered points; one long list flows into columns.",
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
                "list",
                "text",
                "group"
              ],
              "flow": "auto"
            }
          ],
          "description": "Present several related points in a clear sequence. Use bullets for independent points or numbered items for an ordered list.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/list.svg"
          }
        }
      },
      "themes": {
        "classic": {
          "name": "Classic",
          "background": "light1",
          "colorScheme": "cool-horizon",
          "description": "A timeless, clean, and versatile theme with balanced color contrasts and classic typography. Ideal for professional, readable presentations.",
          "fontScheme": "tenorite",
          "dimensions": "widescreen",
          "variants": [
            {
              "id": "light",
              "name": "Light",
              "variant": "light1"
            },
            {
              "id": "light-alt",
              "name": "Light alt",
              "variant": {
                "background": "light1",
                "accents": [
                  "accent6",
                  "accent5",
                  "accent4",
                  "accent1",
                  "accent3",
                  "accent2"
                ]
              }
            },
            {
              "id": "dark",
              "name": "Dark",
              "variant": "dark1"
            },
            {
              "id": "dark-alt",
              "name": "Dark alt",
              "variant": {
                "background": "dark1",
                "accents": [
                  "accent6",
                  "accent5",
                  "accent4",
                  "accent1",
                  "accent3",
                  "accent2"
                ]
              }
            }
          ]
        }
      },
      "colorSchemes": {
        "cool-horizon": {
          "name": "Cool Horizon",
          "accent1": "#2874A6",
          "accent2": "#1B4F72",
          "accent3": "#5499C7",
          "accent4": "#7BDBB2",
          "accent5": "#3AC67A",
          "accent6": "#24A89E",
          "dark1": "#000000",
          "dark2": "#011842",
          "followedHyperlink": "#551A8B",
          "hyperlink": "#0000EE",
          "light1": "#FFFFFF",
          "light2": "#F0F0F0",
          "summary": "Cool blue-green palette tuned for professional business decks.",
          "description": "A balanced cool-toned scheme with deep navy, business blues, and teal accents. It works well across strategy, finance, and technical narratives.",
          "keywords": [
            "professional",
            "trustworthy",
            "calm",
            "technical",
            "versatile"
          ]
        }
      },
      "fontSchemes": {
        "tenorite": {
          "name": "Tenorite",
          "app": "powerpoint",
          "scriptGroup": "latin",
          "languages": [],
          "textSample": "Rounded modern tone",
          "type": "sans-serif",
          "description": "Tenorite is a sans serif OPF font scheme for Latin presentations, using Tenorite Display for headings with Tenorite for body text.",
          "heading": "Tenorite Display",
          "body": "Tenorite"
        }
      }
    }
  }
}
```

## Theme vs. Manual Color + Font

| Approach | When to use |
|----------|------------|
| `theme` parameter | Quick start, general-purpose presentations |
| `colorScheme` + `fontScheme` | Custom branding, specific design requirements |

If you set a `theme` and also set `colorScheme` or `fontScheme`, the explicit values override the theme defaults. This lets you start from a theme and customize selectively.

## Theme Variants

A theme lists its own `variants`. Studio includes Off-white, Sand, Sea green and Ink. Night includes Charcoal,
Panel, Light break and Off-white. Gazette includes Paper, Cream, Brick and Moss. Minimal, Classic and Bold
each include light and dark variants with alternate accent orders.

Set `design.variant` to the variant's background slot or to an object with a `background` slot and an `accents` order.
The example above uses Classic with `"variant": "dark1"`. To change the background of an individual slide, set
`design.variant` on that slide. See [dark vs. light mode](/how-to/dark-vs-light-mode-presentations) to compare the two.

## Background Styles

Each theme sets a default background:

- **Light backgrounds** (`light1`) — white or near-white, professional, easy to print
- **Dark backgrounds** (`dark1`, `dark2`) — dark gray or black, modern, screen-optimized

A variant can also use one of the six accent slots as its background. OPF picks the default text slot based on the background.

## Next Steps

- Customize colors with [color schemes](/how-to/how-to-use-color-schemes-in-presentations)
- Fine-tune typography with [font schemes](/how-to/how-to-choose-font-schemes-for-presentations)
- Browse [all themes](/themes) in the gallery
