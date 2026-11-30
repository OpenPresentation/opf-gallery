---
title: "How to Use the pptx.dev API with Python"
description: "Generate PowerPoint presentations from Python using the pptx.dev REST API — with examples for reports, dashboards, and data-driven slides."
publishedAt: "2026-03-20"
tags: ["python", "api", "getting-started"]
---

## Overview

This guide uses the external pptx.dev generation service. To work locally, import your OPF document into the [gallery editor](/editor) and export PowerPoint from your browser.

Python is one of the most popular languages for data analysis and reporting. The pptx.dev API integrates naturally with Python scripts and applications to turn your data into polished PowerPoint files.

## Prerequisites

- Python 3.8+
- `requests` library (`pip install requests`)
- A pptx.dev API key from your [pptx.dev account](https://www.pptx.dev/sign-up)

## Basic Example

Use the Python example in the [complete authenticated API recipe](/how-to/how-to-generate-a-powerpoint-with-the-api). It sends the OPF JSON body, checks the response status, and writes `response.content` to a file. Keep your API key in `PPTX_API_KEY`.

## Data-Driven Slides from Pandas

Generate chart slides from a Pandas DataFrame:

```python
import pandas as pd

# Fictional example data
df = pd.DataFrame({
    "month": ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    "revenue": [120, 135, 128, 155, 170, 195],
    "users": [4200, 4800, 5100, 5600, 6200, 7000],
})

slides = [
    {"title": "H1 Performance", "subtitle": "Data-driven report"},
    {
        "title": "Revenue Trend",
        "chart": {
            "type": "line-with-markers",
            "data": {
                "columns": ["Month", "Revenue ($K)"],
                "rows": list(zip(df["month"].tolist(), df["revenue"].tolist())),
            },
        },
    },
    {
        "title": "User Growth",
        "chart": {
            "type": "column",
            "data": {
                "columns": ["Month", "Active Users"],
                "rows": list(zip(df["month"].tolist(), df["users"].tolist())),
            },
        },
    },
]

document = {"name": "H1 Performance", "slides": slides}
```

## Saving and Scheduling Reports

Pass `document` as the JSON body in the [complete authenticated API recipe](/how-to/how-to-generate-a-powerpoint-with-the-api). A successful generation returns PowerPoint bytes, not a JSON download URL. Check the HTTP status before writing the file; `401` means authentication failed, `402` means the hosted wallet has insufficient balance, and `422` means the document is invalid.

For a scheduled report, fetch your own data, build the complete document, then run that same request and save or deliver the returned file. The generation API does not schedule jobs or email a download link for you.

## Next Steps

- Learn about [narrative structures](/how-to/how-to-use-narrative-structures) for planning your story arc
- Explore [all chart types](/how-to/how-to-add-charts-to-presentations)
- See [automation patterns](/how-to/how-to-automate-powerpoint-generation) for more ideas
