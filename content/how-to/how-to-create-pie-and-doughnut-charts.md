---
title: "How to Create Pie and Doughnut Charts in PowerPoint"
description: "Generate pie charts and doughnut charts with OPF — perfect for market share, budget allocation, and composition analysis."
publishedAt: "2026-03-20"
tags: ["charts", "pie-charts", "doughnut-charts", "api"]
---

## Overview

Pie and doughnut charts show how parts relate to a whole. OPF supports both — use `pie` for traditional pie charts and `doughnut` for the modern ring variant.

## Chart Types

| Chart type | Description |
|-----------|------------|
| `pie` | Traditional pie chart — slices of a circle |
| `doughnut` | Ring chart — same data, hollow center |

## Example: Market Share Pie Chart

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Market Share — Q1 2026",
  "language": "en-US",
  "slides": [
    {
      "layout": "chart",
      "title": "Market Share — Q1 2026",
      "chart": {
        "type": "pie",
        "data": {
          "columns": [
            "Series",
            "Our Product",
            "Competitor A",
            "Competitor B",
            "Others"
          ],
          "rows": [
            [
              "Share",
              35,
              28,
              22,
              15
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

## Example: Budget Allocation Doughnut

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "2026 Budget Allocation",
  "language": "en-US",
  "slides": [
    {
      "layout": "chart",
      "title": "2026 Budget Allocation",
      "chart": {
        "type": "doughnut",
        "data": {
          "columns": [
            "Series",
            "Engineering",
            "Sales",
            "Marketing",
            "Operations",
            "G&A"
          ],
          "rows": [
            [
              "Budget %",
              40,
              25,
              15,
              12,
              8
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

## Pie vs. Doughnut

Both display the same data. Choose based on aesthetics:

- **Pie** — classic, universally understood. Good for audiences unfamiliar with data visualization.
- **Doughnut** — modern, less visual weight. The hollow center can be used for a summary number in print designs.

## Best Practices

1. **Limit to 5-6 segments.** More than that makes the chart hard to read. Group small segments into "Others."
2. **Order slices by size.** Largest segment first (clockwise from 12 o'clock) helps scanning.
3. **Use meaningful labels.** "Engineering — 40%" is better than just "40%."
4. **Avoid pie charts for close values.** If all segments are similar sizes, use a bar chart instead — it is easier to compare.

## When Not to Use Pie/Doughnut

| Situation | Better alternative |
|-----------|-------------------|
| Comparing exact values | Column or bar chart |
| Showing trends over time | Line chart |
| More than 6 categories | Stacked bar or treemap |
| All segments are similar sizes | Bar chart |

## Next Steps

- Explore [column and bar charts](/how-to/how-to-create-column-and-bar-charts) for comparisons
- Try [specialty charts](/how-to/how-to-use-specialty-charts) like treemap and funnel
- See all [chart types](/how-to/how-to-add-charts-to-presentations)
