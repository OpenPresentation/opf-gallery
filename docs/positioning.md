# OPF.gallery positioning

**The source code of great slides.** Themes, colors, fonts, layouts, charts, story outlines and pictures: the choices behind a good deck, already made and free to take. OPF makes a deck a text file that AI agents, people and code can all work on. The gallery is the open library of everything that file can name.

The ideal customers below are a working judgment from the site and the project’s decisions. They have not been checked against visitor data.

## Vision

Every slide, made by a person or an AI agent, can draw on a free, open library of design and pictures.

## Product statement

For AI agents and people making slides, OPF.gallery is the free library of themes, layouts, pictures, maps and icons. Every piece can be named, recolored and reused without a license worry. Unlike stock sites, it is built for slides and readable by machines.

## Ideal customers

| Who | Trigger | Problem | First win |
| --- | --- | --- | --- |
| 1. AI agents and the developers of slide tools | A deck needs a picture or a design | Agents invent picture links. Licenses are unclear. Designs vary from run to run | Ask for a picture or layout by name and get the same file every time |
| 2. People building a deck this week: consultants, analysts, founders, sales | A slide is missing a map, a logo, an icon or a start | Stock sites charge or ask for an account. Pictures clash with the deck | Download a sales region map in the deck’s colors |

Teams that want a hosted gallery of their own, with accounts and private decks, are served by [openpresentation.com](https://www.openpresentation.com). This repository stays open source, so a team can still [run its own copy](hosting.md).

## StoryBrand by Donald Miller

1. **Hero**: an agent or a person who needs a slide to look right, now.
2. **Problem**: stock sites are paywalled, licenses are unclear, pictures clash with the deck’s colors, and agents make up picture links that do not exist.
3. **Guide**: OPF.gallery, the open library built for slides.
4. **Plan**: search, copy the name or the file, put it on the slide.
5. **Action**: [search the library](https://opf.gallery/).
6. **Stakes**: a broken picture or a license problem in front of a client.
7. **Success**: a slide that looks designed, with every piece free to use.

## What people go to stock and template sites for

| Job | Where they go today | OPF.gallery |
| --- | --- | --- |
| A picture for one slide: photo, icon, illustration, background | Stock photo and icon sites | Have. Photos are few |
| A map, a flag or a logo | Search engines, with unclear rights | Have |
| An infographic: timeline, roadmap, process, funnel, org chart, table | Template sites | Have, grouped by job on [Infographics](https://opf.gallery/infographics) |
| A whole deck for an occasion: pitch, quarterly review, proposal, company profile | Template sites | Have 19 [starter decks](https://opf.gallery/decks), two of them in six languages, and an outline for more occasions |
| A frame for a screenshot: phone, laptop, browser | Mockup sites | Planned |
| Pieces that match: icons, pictures and colors in one style | Paid packs | Have six [kits](https://opf.gallery/kits) and the themes |
| A file for the app they use: PowerPoint, Google Slides, Keynote, PNG, SVG | Template sites | Have PowerPoint, PDF, PNG and SVG. Decks, layouts and kits download as PowerPoint in one step |
| People for a team or quote slide | Avatar and illustration sites | Have hand-drawn people. Portrait placeholders are planned |
| A short clip, a 3D object | Video and 3D stock sites | Have 30 clips. More are planned |
| A picture nobody has drawn yet, or one in the company’s brand | AI tools | Not here. That is [openpresentation.com](https://www.openpresentation.com) |

Music, sound effects, fonts for sale and website templates are outside a slide library and stay out.

## Pains, gains and features

| Pain | Gain | Feature today | Next |
| --- | --- | --- | --- |
| Agents make up picture links | A name that always gives the same file | Names, `/llms.txt`, registry, and one search over every library at `/api/pictures` | The same search in the OPF connector |
| “May I use this at work?” | The answer is on the page | The same plain badge on every picture, with its credit line | |
| Pictures clash with the deck | The picture follows the deck’s colors | Our drawings, maps, icons and one-color logos recolor | Illustrations too |
| A business picture is hard to find | Found in one search | Search covers every picture, and each has its own page | |
| Few photos | Enough to finish a deck | 79 photos | A few hundred business photos |
| A blank slide | A designed start | Starter decks by occasion, layouts, themes, narratives, editor | |
| It has to be in our brand | A clear next step | A link to openpresentation.com | |

## Messaging

**The source code of great slides.** Then the four reliefs: no blank slide, no guessing what matches, no license worry, no made-up names. The gallery covers every choice in a deck, not only pictures, so never lead with one category. Show real pieces with their names before explaining OPF.

- **Agents and builders**: every piece has a name that stays the same and a [JSON record](opf-catalog.md).
- **People**: search, copy or download, no sign-up.
- **Rights**: say “free to use” and point to the license on the page. Logos stay their owners’ trademarks.

**Test**: can a new visitor find a map of their sales regions and put it on a slide in two minutes? Can an agent do the same from `/llms.txt`?
