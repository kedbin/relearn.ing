---
title: "The No Frills List: From a saved recipe to a weekly price check"
date: "2026-12-12"
description: "Saturday morning, I woke up hungry. I opened the fridge. I’d run out of food."
techStack: ["Python", "Node.js", "Firefox BiDi"]
audioUrl: "/audio/no-frills.mp3"
---

I built a read-only tool called `nf` to check my weekly list, one store at a time, without making an agent read the same pages every week.

## Start with dinner

One of those recipes was garlic shrimp spaghetti. Our shopping list says **two bags of shrimp**. Why two?

I picked the recipe from our saved collection and adapted it by hand. Four portions: two for dinner, two for lunch. That takes 500 g of shrimp and 400 g of dry spaghetti, with broccoli, garlic and oil. Another 100 g of shrimp goes into steamed egg custard. A second pasta dinner uses another 400 g of spaghetti.

Before I search for a price, I need to look in the cupboard.

<div data-nf="plan"></div>

I do this planning before I run `nf`. It doesn’t import Instagram posts or know what’s in my freezer. I give it a weekly list of short names and package counts: two of `pacific-white-shrimp`, one of `spaghetti` if the cupboard is empty. That means I can change dinner without teaching the browser about recipes.

## Find the bag, not the cheapest result

I searched normally, then looked in Firefox’s Network panel at what came back. I recognised the names and prices on the page in a response called JSON. It’s just text with labels. Inside the product grid was a list called `productTiles`. Each tile described one product.

The useful surprise was a field that’s easy to miss while shopping: `productId`. I saved it next to the pack size in my catalog. Now a search for *shrimp* finds candidates. The number, also called a SKU, picks the bag.

<div data-nf="search"></div>

A strict match costs me something. If a package changes and gets a new number, I get a hole in my list. I prefer that to discovering at dinner that I’ve bought half the shrimp.

## Keep Firefox. Stop rebuilding the page.

I could drive Firefox from one results page to the next, waiting for each page to load and its controls to come to life. I still **drive Firefox**. What changed is the work I ask it to do inside the tab.

I use WebDriver BiDi, Firefox’s remote control. My program checks the browser profile and running process against the dedicated grocery session, opens one background tab and loads a search page. Then it asks the same site for search data, one request at a time. The search words and requested store number are inputs. I don’t copy sign-in details out of the browser or change the selected store.

That saves me repeated page setup. It says nothing about how much text the AI reads. I could still send it a mountain of JSON.

<div data-nf="context"></div>

Reading just the product cards on the page can be compact too. I use that route when I need evidence the page actually shows, such as an enabled Add button. It depends on the layout and my page reader only knows one location. For a whole list I prefer the labelled fields. They’re easier to match, but the site can change them. This isn’t a public shopping API.

In one live run, the browser was already open. The tool made **22 JSON requests in 69.658 seconds**. The earlier run made 22 in 61.6 seconds. No measured speedup. These were two JSON runs, not a race against reading the visible page. The first page already contained some results, but I couldn’t confirm their store, so I reused none of them. The gain I care about is being able to run the list without an agent interpreting each page.

## Can I buy it there?

I got 22 prices for 28 units. **Zero items had confirmed availability.** That doesn’t mean the shelves were empty. The response gave me prices, not enough evidence to promise pickup.

I keep each store’s results separate. The number I sent tells me which location I asked for. It doesn’t independently prove the response belongs to that location. A conflicting number stops the run. A missing product stays missing, even if the other store has a price.

<div data-nf="review"></div>

I rank deals by percentage saved, then dollars saved, leaving out ads. A deal is only useful if I qualify for it. Produce sold by weight can change the bill again. And if I’ve chosen a particular product for dietary reasons, a similar name is no assurance that the ingredients are safe.

I can compare estimated fees offline or prepare a checklist. I can even compare the list with a saved cart snapshot. That’s a proposed change on my computer. **There’s no live cart writer in this tool.** Any assisted cart work would be a separate task with separate permission. I check the location, labels, substitutions, actual pickup or delivery slot, fees and final total before I agree to pay.

## What I’d take to another shop

I’d keep the weekly list, package arithmetic and rules for what counts as an answer. I already have code to read a batch one search at a time, turn prices into cents, keep observations separate by store and return just the matches. Reusing a recent price is optional. It’s handy for revising the menu, not for proving stock.

I’d replace the part that speaks No Frills: the search page, its fields and its product numbers. A second retailer would need its own checked reader and a new mapping from my list to its packages.

<div data-nf="builder"></div>

The question I’d give an assistant now is, *“Does the difference pay for a second trip?”* On Saturday morning, I’d rather be choosing a pickup time than reading another page of shrimp.
