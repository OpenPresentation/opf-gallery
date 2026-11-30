---
title: "How to Create Map Charts in PowerPoint Presentations"
description: "Visualize geographic data with map charts in PowerPoint — including world maps, US state maps, and regional charts using OPF."
publishedAt: "2026-03-20"
tags: ["charts", "maps", "data-visualization", "api"]
---

## Overview

Use the OPF `world` chart type to describe geographic categories and their values, such as revenue by state or country. The OPF renderer previews each region as a labeled tile. PowerPoint can draw a geographic map from the exported data when it can resolve the place names.

## One Map Chart Type

`world` is OPF’s geographic chart identifier. Put place names in the data’s category columns and values in its rows; there are no separate chart types for US states, UK regions, Canadian provinces or Australian states. Place names alone do not guarantee geographic matching or automatic zoom. Check the generated presentation in your target application before relying on a map.

## Example: US Revenue by State

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Revenue by State — Q1 2026",
  "language": "en-US",
  "slides": [
    {
      "layout": "chart",
      "title": "Revenue by State — Q1 2026",
      "chart": {
        "type": "world",
        "data": {
          "columns": [
            "Series",
            "California",
            "Texas",
            "New York",
            "Florida",
            "Illinois",
            "Washington",
            "Massachusetts"
          ],
          "rows": [
            [
              "Revenue ($K)",
              450,
              280,
              320,
              190,
              150,
              120,
              110
            ]
          ]
        }
      },
      "design": {
        "titleAlignment": "center",
        "contentAlignment": "center"
      }
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "chart": {
          "name": "Chart",
          "summary": "One to six charts, with an optional note.",
          "tags": [
            "Visuals"
          ],
          "direction": "column",
          "regions": [
            {
              "name": "title"
            },
            {
              "name": "body",
              "accepts": [
                "chart",
                "group",
                "diagram"
              ],
              "flow": "grid"
            },
            {
              "name": "aside",
              "size": "auto",
              "accepts": [
                "text"
              ],
              "role": "supporting",
              "max": 1
            }
          ],
          "description": "Give a chart enough space to show its evidence. Use the title to state the conclusion and labels to explain the measures.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/chart.svg"
          }
        }
      }
    }
  }
}
```

## Example: Global Customer Distribution

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Global Customer Distribution",
  "language": "en-US",
  "slides": [
    {
      "layout": "chart",
      "title": "Global Customer Distribution",
      "chart": {
        "type": "world",
        "data": {
          "columns": [
            "Series",
            "United States",
            "United Kingdom",
            "Germany",
            "Japan",
            "Australia",
            "Brazil",
            "India"
          ],
          "rows": [
            [
              "Customers",
              2400,
              580,
              420,
              310,
              280,
              190,
              150
            ]
          ]
        }
      },
      "design": {
        "titleAlignment": "center",
        "contentAlignment": "center"
      }
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "chart": {
          "name": "Chart",
          "summary": "One to six charts, with an optional note.",
          "tags": [
            "Visuals"
          ],
          "direction": "column",
          "regions": [
            {
              "name": "title"
            },
            {
              "name": "body",
              "accepts": [
                "chart",
                "group",
                "diagram"
              ],
              "flow": "grid"
            },
            {
              "name": "aside",
              "size": "auto",
              "accepts": [
                "text"
              ],
              "role": "supporting",
              "max": 1
            }
          ],
          "description": "Give a chart enough space to show its evidence. Use the title to state the conclusion and labels to explain the measures.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/chart.svg"
          }
        }
      }
    }
  }
}
```

## Example: UK Regional Performance

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Sales by UK Region",
  "language": "en-US",
  "slides": [
    {
      "layout": "chart",
      "title": "Sales by UK Region",
      "chart": {
        "type": "world",
        "data": {
          "columns": [
            "Series",
            "London",
            "South East",
            "North West",
            "Scotland",
            "West Midlands"
          ],
          "rows": [
            [
              "Sales ($K)",
              320,
              180,
              150,
              120,
              95
            ]
          ]
        }
      },
      "design": {
        "titleAlignment": "center",
        "contentAlignment": "center"
      }
    }
  ],
  "catalogs": {
    "default": {
      "source": "https://www.pptx.gallery",
      "layouts": {
        "chart": {
          "name": "Chart",
          "summary": "One to six charts, with an optional note.",
          "tags": [
            "Visuals"
          ],
          "direction": "column",
          "regions": [
            {
              "name": "title"
            },
            {
              "name": "body",
              "accepts": [
                "chart",
                "group",
                "diagram"
              ],
              "flow": "grid"
            },
            {
              "name": "aside",
              "size": "auto",
              "accepts": [
                "text"
              ],
              "role": "supporting",
              "max": 1
            }
          ],
          "description": "Give a chart enough space to show its evidence. Use the title to state the conclusion and labels to explain the measures.",
          "preview": {
            "vectorSrc": "https://www.pptx.gallery/layout-previews/chart.svg"
          }
        }
      }
    }
  }
}
```

## When to Use Map Charts

| Use case | Map type |
|----------|---------|
| International sales | `world` |
| US market analysis | `world`, with US states in the category column |
| UK regional strategy | `world`, with UK regions in the category column |
| Canadian market | `world`, with Canadian places in the category column |
| Australian operations | `world`, with Australian places in the category column |

## Tips for Map Charts

1. **Include only regions with data.** Empty regions display as neutral — no need to include zero values.
2. **Use 5-10 data points.** Too many regions makes the chart hard to read at presentation scale.
3. **Pair with a table or bar chart** on the next slide for exact values. Maps are good for patterns, not precision.
4. **Choose color schemes carefully.** Choose a scheme with enough contrast for the labels and values.

## Next Steps

- Explore [specialty charts](/how-to/how-to-use-specialty-charts) for more data visualization
- Add KPIs with [number slides](/how-to/how-to-build-kpi-and-number-slides)
- See all [chart types](/how-to/how-to-add-charts-to-presentations)
