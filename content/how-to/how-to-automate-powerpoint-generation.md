---
title: "How to Automate PowerPoint Generation with an API"
description: "Stop building slides by hand. Learn how to automate PowerPoint file generation using the pptx.dev REST API — with examples in curl, JavaScript, and Python."
publishedAt: "2026-03-20"
tags: ["automation", "api", "getting-started"]
---

## Overview

This guide uses the external pptx.dev generation service. To work locally, import your OPF document into the [gallery editor](/editor) and export PowerPoint from your browser.

Manual PowerPoint creation is a time sink. Teams spend hours every week formatting slides that could be generated programmatically. The pptx.dev API lets you automate the entire process — feed in data, get back a polished `.pptx` file.

## Why Automate?

| Manual process | Automated alternative |
|---------------|---------------------|
| 6+ hours building a QBR deck | 2 seconds via API call |
| Inconsistent formatting across team | Same color scheme and fonts every time |
| Copy-paste errors from data sources | Data piped directly from your systems |
| One-off slides that can't be reused | Templates that generate on demand |

## The Basics

The pptx.dev API accepts your authored OPF presentation and returns the generated PowerPoint file directly. Follow the [complete authenticated API recipe](/how-to/how-to-generate-a-powerpoint-with-the-api) for authentication, error handling, and saving the response.

## Example: Complete OPF Document

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Automated Report",
  "language": "en-US",
  "design": {
    "theme": "minimal"
  },
  "slides": [
    {
      "layout": "cover",
      "title": "Monthly Report",
      "subtitle": "March 2026",
      "design": {
        "title": {
          "align": "center"
        }
      }
    },
    {
      "layout": "metrics",
      "title": "Key Metrics",
      "blocks": [
        {
          "metric": {
            "value": "$2.4M",
            "label": "Revenue"
          }
        },
        {
          "metric": {
            "value": "1,200",
            "label": "New Users"
          }
        },
        {
          "metric": {
            "value": "96%",
            "label": "Uptime"
          }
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
        "metrics": {
          "name": "Metrics",
          "summary": "One to six headline numbers, with an optional note.",
          "keywords": [
            "Numbers"
          ],
          "design": {
            "align": "center"
          },
          "direction": "column",
          "regions": [
            {
              "name": "title"
            },
            {
              "name": "body",
              "accepts": [
                "metric",
                "group"
              ],
              "flow": "grid",
              "anchor": {
                "y": "middle"
              }
            },
            {
              "name": "aside",
              "size": "auto",
              "accepts": [
                "text",
                "list"
              ],
              "role": "supporting",
              "max": 1
            }
          ],
          "description": "Highlight a small set of important numbers. Give each number a label and the context needed to interpret it.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/metrics.svg"
          }
        }
      },
      "themes": {
        "minimal": {
          "name": "Minimal",
          "description": "A clean, minimalistic theme with a focus on simplicity and readability. Ideal for professional, straightforward presentations.",
          "colorScheme": "cool-horizon",
          "fontScheme": "aptos",
          "background": "dark2",
          "dimensions": "widescreen"
        }
      },
      "colorSchemes": {
        "cool-horizon": {
          "name": "Cool Horizon",
          "summary": "Cool blue-green palette tuned for professional business decks.",
          "description": "A balanced cool-toned scheme with deep navy, business blues, and teal accents. It works well across strategy, finance, and technical narratives.",
          "accent1": "#2874A6",
          "accent2": "#1B4F72",
          "accent3": "#5499C7",
          "accent4": "#7BDBB2",
          "accent5": "#3AC67A",
          "accent6": "#24A89E",
          "dark1": "#000000",
          "dark2": "#011842",
          "light1": "#FFFFFF",
          "light2": "#F0F0F0",
          "hyperlink": "#0000EE",
          "followedHyperlink": "#551A8B",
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

## Example: JavaScript / Node.js

```typescript
type ReportData = {
  month: string; teamName: string;
  kpis: { value: string | number; name: string }[];
  months: string[]; revenueByMonth: number[];
};

function buildDeck(data: ReportData) {
  return {
    name: `${data.month} Report`,
    slides: [
      { title: `${data.month} Report`, subtitle: data.teamName },
      {
        title: "Key Metrics",
        blocks: data.kpis.map(kpi => ({ metric: { value: kpi.value, label: kpi.name } })),
      },
      {
        title: "Revenue Trend",
        chart: {
          type: "line-with-markers",
          data: {
            columns: ["Month", "Revenue"],
            rows: data.months.map((month, index) => [month, data.revenueByMonth[index]]),
          },
        },
      },
    ],
  };
}
```

## Example: Python

```python
def build_deck(title, kpis):
    return {
        "name": title,
        "slides": [
            {"title": title},
            {
                "title": "Key Metrics",
                "blocks": [
                    {"metric": {"value": k["value"], "label": k["name"]}}
                    for k in kpis
                ],
            },
        ],
    }
```

Pass the document returned by either builder to the [complete authenticated API recipe](/how-to/how-to-generate-a-powerpoint-with-the-api); keep API credentials on your server.

## Common Automation Patterns

### Scheduled Reports

Generate weekly or monthly decks automatically:

1. Fetch data from your analytics API
2. Build the slide JSON from the data
3. Call the pptx.dev API
4. Deliver the saved PowerPoint file through your own application

### CRM-Triggered Decks

Generate a personalized sales deck when a deal reaches a certain stage:

1. CRM webhook fires on stage change
2. Your server pulls deal data and customer info
3. Generates a branded deck with the `persuasive-sales` narrative
4. Attaches the file to the deal record

### Self-Service Dashboards

Let users generate their own decks from a web interface:

1. User selects metrics and time range
2. Your frontend calls your backend
3. Backend assembles the slide JSON and calls the pptx.dev API
4. User downloads the file immediately

## Next Steps

- Learn about [narrative structures](/how-to/how-to-use-narrative-structures) for planning your story arc
- Explore [all layouts](/layouts) for slide building blocks
- Set up [themes](/how-to/how-to-apply-themes-to-presentations) for consistent branding
