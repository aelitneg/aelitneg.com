---
title: Creating for Humans
pubDate: 2026-10-09
image:
  url: /src/assets/images/Pale_Blue_Dot.png
  ariaLabel: Pale Blue Dot on Wikipedia.
  alt: A photograph of the Earth from 3.7 billion miles (40.5 AU) away. The image is black with three bands of sunlight. Earth appears as a single blue pixel about halfway up the rightmost band of sunlight.
  caption: <i>Pale Blue Dot</i>, Voyager 1, 14 Feb 1990.<br>Almost every human thought that has ever occurred has been on that one blue pixel.
  link: https://en.wikipedia.org/wiki/Pale_Blue_Dot
audio:
  url: https://static.aelitneg.com/audio/creating-for-humans.mp3
  length: 11966528
---

When I restarted the process of building my new website for the nth time, I stopped and asked myself, "Why?" After several iterations over several drams, I landed on the idea that it's important for humans to create and share ideas with each other. I think this point is becoming more relevant as we are being increasingly inundated by AI-generated content. So I set out with one goal in mind: create a site for humans. In this inaugural post, I'll explain some of the things I've done to make this a reality.

## Accessibility

I am making a point by putting this section first. Accessibility on the web is all too often treated as an afterthought, if it's even considered at all. Because I am creating this site expressly for consumption by humans, I feel I have a duty to be inclusive of everyone in that group.

While working towards a 100% accessibility score on Lighthouse, I learned a little bit about how visually impaired people experience the internet. Personally, I prefer links to open in new tabs; however, [according to the WCAG](https://www.w3.org/WAI/WCAG21/Techniques/general/G200), this can be disorienting to people using screen readers. The way we're meant to handle it is to indicate that a link will open in a new window or tab. I chose to append the phrase `(opens in new tab)` to the `aria-label` for each link on the site, including the one above.

## Audio

In 2025, I had the opportunity to volunteer with a talking newspaper. Each week, the volunteers would select articles from various local print newspapers and record themselves reading the articles aloud. The recordings would then be edited together and distributed to the listeners in the community via good old-fashioned post.

Once, I asked one of the organisers why all this was necessary when we have these newfangled things like the internet. They explained that, besides these small local papers not being distributed digitally, the listeners really enjoyed hearing the news read by real people. Their response really resonated with me, and I started to notice how the readers described the pictures. The added context went far beyond what is reasonable for the humble `alt` attribute.

That's why each blog post on this site will have an audio version, narrated by me. Because the audio version will also be included in the RSS feed, I now sort of have a podcast too. Though the temptation to build a custom player was strong, I felt it was more than I wanted to bite off just now. An accessible player is on my ever-growing to-do list – maybe a job for Web Components.

## Visual

Once upon a time on [Hacker News](https://news.ycombinator.com/item?id=32799872), I read a post about the [Atkinson Hyperlegible® font](https://www.brailleinstitute.org/freefont/). This is a free font from the Braille Institute, designed to be easy to read. Personally, I love the subtle details that make it pleasing to my eyes, especially the unambiguous letterforms (e.g. B/8, O/0). This has become my favourite font and I use it wherever I can.

Another subtle visual element of the site is the CSS transition between the light and dark themes. Now that you've gone and pushed the button, the transition is there to minimise the screen flashing for those who might be sensitive to it. For me, it also just adds a certain relaxing vibe.

## AI

Up until this point, I've been rambling on about all the things that make the site friendly to humans. I've also taken steps to protect the site from bots, especially AI scrapers. Just to be clear, I'm not against AI. It's a remarkably powerful tool that I believe is going to do some really great (and some really terrible) things to the world, just like the internet.

The copy for the website is licensed under [NON-AI-CC0](https://github.com/non-ai-licenses/non-ai-licenses/blob/main/NON-AI-CC0). TL;DR: it basically puts the text of the site in the public domain (you're welcome), but excludes it from use in AI training datasets. Because we know big tech always respects open-source licences, I'm also using Cloudflare's suite of tools to block AI bots. My favourite is called [AI Labyrinth](https://developers.cloudflare.com/bots/additional-configurations/ai-labyrinth/), which injects invisible `nofollow` honeypot links directly into the HTML. Badly behaving bots that crawl these links are identified and their details fed back into the system so that everyone using the service benefits.

## Imperfection

With AI's ability to automate seemingly everything, I think it's important that we don't lose sight of the things that we enjoy doing. For me, one of those things is hand-crafting code, so I will continue to do that every chance I get. It won't be perfect, but that's the point.
