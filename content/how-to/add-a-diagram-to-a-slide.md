---
title: "Add a Diagram to a Slide"
description: "Write a flowchart, sequence, mind map or timeline as Mermaid, Graphviz DOT or PlantUML source in an OPF slide, in JSON, YAML or Markdown, and let the deck draw it in its own fonts and colors."
publishedAt: "2026-11-04"
readingTime: "6 min read"
tags: ["diagrams", "mermaid", "dot", "plantuml", "opf", "layouts", "accessibility"]
---

# Add a Diagram to a Slide

A diagram in OPF is text. You write Mermaid, Graphviz DOT or PlantUML source in a slide's `diagram` field, and the engines draw it in the deck's own fonts and colors. A flowchart on a slide with the `classic` theme looks like the rest of that deck; the same source on a dark variant redraws itself for the dark background. Keep the source in the deck; exporting does not require a separately maintained picture.

Browse the [Diagrams](/diagrams) gallery for a sample of each family, from a [flowchart](/diagrams/flowchart) to a [Sankey](/diagrams/sankey) or an [Ishikawa](/diagrams/ishikawa) diagram, each with its copyable OPF JSON and Markdown.

## When a diagram is the right content kind

Choose the content kind by what the content is:

- **Steps, decisions, systems and how they connect, messages between parties, states, hierarchies, entity models** are diagrams.
- **Numbers that should stay editable data** belong in a [chart](/charts). A Mermaid `pie` is a quick picture; a chart payload keeps the values as data with the chart design.
- **Dated milestones with a status** read best as a `timeline` payload, which has a status design.

## In JSON

The shortest form is a string of Mermaid source. Its first word names the family (`flowchart`, `sequenceDiagram`, `mindmap`, `timeline` and so on):

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Sales pipeline",
  "slides": [
    {
      "title": "Every qualified lead gets a discovery call",
      "diagram": "flowchart LR\n  A[New lead] --> B{Qualified?}\n  B -->|yes| C[Discovery call]\n  B -->|no| D[Nurture]\n  C --> E[Proposal]"
    }
  ]
}
```

The object form adds `alt`, the text alternative, and `syntax`: `"mermaid"` (the default), `"dot"` or `"plantuml"`:

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Order flow",
  "slides": [
    {
      "title": "Payment is authorized before the order is confirmed",
      "diagram": {
        "source": "sequenceDiagram\n  Customer->>Store: Place order\n  Store->>Payments: Authorize card\n  Payments-->>Store: Approved\n  Store-->>Customer: Order confirmed",
        "alt": "The store asks payments to authorize the card and confirms the order once it is approved."
      },
      "caption": "Figure 1. Checkout"
    }
  ]
}
```

A diagram can also be a block, so it can sit beside text. Give the slide `blocks`, and the diagram takes its own cell:

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Review loop",
  "slides": [
    {
      "title": "A rejected brief returns to its author",
      "blocks": [
        { "bullets": ["Every brief is reviewed within two days", "Approved work goes straight to the build"] },
        { "diagram": "flowchart TB\n  A[Brief] --> B{Approved?}\n  B -->|yes| C[Build]\n  B -->|no| A" }
      ]
    }
  ]
}
```

## In YAML

A block scalar keeps the source readable, with one line per Mermaid statement:

```yaml
name: Strategy
slides:
  - title: Three themes carry the 2027 plan
    diagram:
      alt: The strategy has three themes, growth, efficiency and people, each with two initiatives.
      source: |-
        mindmap
          root((2027 Strategy))
            Growth
              New regions
              Partners
            Efficiency
              Automation
              Shared services
            People
              Hiring
              Training
```

## In Markdown

In OPF Markdown, a fenced block whose info word is `mermaid`, `dot` or `plantuml` is a diagram, and an optional `alt="..."` after the word is its text alternative. Converting the deck to Markdown writes a diagram back the same way, so the round trip is lossless:

````markdown
# Every request is reviewed before it ships

```mermaid alt="A request is approved or revised, then built."
flowchart LR
  A[Request] --> B{Approved?}
  B -->|yes| C[Build]
  B -->|no| D[Revise]
  D --> A
```
````

Each page in the [Diagrams](/diagrams) gallery shows its sample as this fence, ready to paste.

## Graphviz DOT and PlantUML

Choose the source language explicitly. OPF reads bounded DOT and PlantUML subsets and sends them to the same pele layout and drawing engine as Mermaid. There is no external Graphviz installation or PlantUML JVM, and their full languages and pixel layouts are not implied.

### A DOT pipeline

The [DOT pipeline](/diagrams/dot-pipeline) groups continuous integration stages, labels the review path and uses a dashed retry edge. Write `syntax: "dot"` in JSON:

```json
{
  "$schema": "https://openpresentation.org/schema/opf/v1",
  "name": "Release pipeline",
  "slides": [
    {
      "title": "Every change passes the same pipeline",
      "diagram": {
        "source": "digraph release {\n  rankdir=LR\n  node [shape=box, style=rounded]\n  subgraph cluster_ci {\n    label=\"Continuous integration\"\n    Commit -> Build -> Test\n  }\n  Review [shape=diamond, label=\"Approved?\"]\n  Test -> Review [label=\"passes\"]\n  Test -> Build [label=\"fails\", style=dashed]\n  Review -> Release [label=\"yes\"]\n  Release [shape=ellipse]\n}",
        "syntax": "dot",
        "alt": "A commit is built and tested in continuous integration. Passing tests go to approval and release; failed tests return to build."
      }
    }
  ]
}
```

The [DOT states](/diagrams/dot-states) sample uses circular nodes for a draft/review/published lifecycle. DOT uses layered layout; other Graphviz layout engines such as `neato` and HTML table labels are refused. Colors, fonts and fixed coordinates from Graphviz attributes do not determine OPF's drawing; the deck supplies its design.

### A PlantUML activity

The [PlantUML activity](/diagrams/plantuml-activity) sample uses the current activity syntax, with actions and an approval decision. Its Markdown fence carries the language:

````markdown
# Every brief is reviewed before it is built

```plantuml alt="A brief is written and reviewed. Approval leads to building the deck; rejection leads to revision, then the activity stops."
@startuml
start
:Write the brief;
if (Approved?) then (yes)
  :Build the deck;
else (no)
  :Revise it;
endif
stop
@enduml
```
````

For messages between systems, use the [PlantUML sequence](/diagrams/plantuml-sequence) sample. The reader covers selected sequence, class, state, current activity, use-case, component/deployment, mind-map and Gantt constructs. Preprocessing, includes, unsupported diagram kinds and lines outside the supported subset are refused with a finding. Keep one diagram per source, within 20,000 characters and 500 connections or messages.

The source language and the renderer family are different choices: DOT graphs and PlantUML activities can share the flowchart renderer, and a PlantUML sequence can share the sequence renderer with Mermaid. A shared renderer does not establish full language equivalence or qualify every sample for native PowerPoint export.

## Write alt text that says what it shows

`alt` is what a screen reader reads and what the PowerPoint export writes as the description of the diagram's group or picture. Say what the diagram shows, not that it is a diagram: "A brief goes to review; approved work is built, rejected work returns to the brief." Without `alt`, engines derive one from the diagram type and its labels, which names the parts but not the point.

## Which layouts take a diagram

A slide with no `layout` composes a diagram on its own. To place one in a layout region, use a layout whose region accepts the `diagram` kind. In the default catalog these regions do:

| Layout | Region |
| --- | --- |
| [Chart](/layouts/chart) | `body` |
| [Chart beside](/layouts/chart-beside) | `body` |
| [Image](/layouts/image), [Image beside](/layouts/image-beside), [Hero](/layouts/hero) | `media` |
| [Comparison](/layouts/comparison), [Two columns](/layouts/two-column) | `first` and `second` |
| [Three columns](/layouts/three-column) | `first`, `second` and `third` |
| [Process](/layouts/process) | `body` |
| [Timeline](/layouts/timeline) | `body` |

Each layout lists the kinds its regions accept on its page. A slide that pins a diagram to a region that does not accept it gets a warning, and the diagram is bound by kind instead.

## How the deck styles it

You do not pick colors or fonts for a diagram; the slide does:

- **Node fills** are tints of the first accent of the [color scheme](/colors), in the slide variant's order, over the surface the diagram sits on.
- **Data series**, such as pie slices, timeline sections and mind map branches, use the same series palette as the slide's charts.
- **Labels** use the [font scheme](/font-schemes)'s body font and keep 4.5:1 contrast against their fill.
- **Dark slides** redraw the same source from the dark surface, so `design.variant: "dark1"` needs no change to the diagram.

Mermaid's own theming (`%%{init}%%`, themes) is ignored. Authored `style` and `classDef` colors are kept, but a shape with an authored color stops following the deck, so leave them out and let the [theme](/themes) decide.

## Keep it readable

A diagram is laid out for the space it has, with labels no smaller than the deck's readability floor. When it does not fit, the slide reports it rather than shrinking the text. Fix it in the content:

- give the diagram a slide or a region of its own;
- turn its direction (`flowchart TB` instead of `LR`, or the reverse);
- split it into two diagrams, or shorten the labels.

PowerPoint export uses grouped native shapes and text when the rendered family and drawing pass the exporter's qualification. Other drawings use an SVG picture with a PNG fallback. Language selection alone does not guarantee native output. Only supported straight, unarrowed edges become glued connectors; other edges can be freeform paths and need not reroute when a node moves. Keep the source as the truth, edit it in OPF and export again. `diagrams: "picture"` (`opf convert --diagrams picture`) explicitly selects the picture path.
