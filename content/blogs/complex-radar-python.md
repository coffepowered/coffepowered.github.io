+++
title = "A (reasonably) complex radar chart"
type = "blog"
date = 2022-03-11T21:28:43-05:00
description = "Displaying multivariate data in Python: radar chart caveats, scaling, and a custom matplotlib recipe."
image = "/img/blogs/radar-chart.png"
tags = ["python", "data-viz", "matplotlib"]
categories = ["gist", "python"]
twitter = true
+++

A radar (or spider) chart is a convenient method of displaying multivariate data in a form of 2-dimensional chart.

When I say convenient, I mean it is particularly well-accepted by people and gives a good intuition when comparing different items/subjects.

Think about comparing 2 (or more) football players in terms of dribbling, running speed, shots and pressure. Even with only four variables bar plot would become cumbersome to deal with and not immediate to perceive. That’s why they are particularly [popular in sports analytics](https://statsbomb.com/articles/soccer/revisiting-radars/).

### Incoveniences

However, radar charts come with their own incoveniences:

- eye tends to focus on area, so order of the variables must be chosen widely (see below)
- it’s extremely simple to **perceive** differences, but harder to examinate trade-offs and understand what they mean
- [and more minor stuff](https://en.wikipedia.org/wiki/Radar_chart#cite_note-NIST03-5).

<blockquote class="twitter-tweet"><p dir="ltr" lang="en">A reminder, blatantly plagiarized from <a href="https://twitter.com/stat_sam?ref_src=twsrc%5Etfw">@stat_sam</a>, of why radar plots are misleading. Eye focuses on area, not length. <a href="https://t.co/Dk3gcn1GD1">pic.twitter.com/Dk3gcn1GD1</a></p>— Luke Bornn (@LukeBornn) <a href="https://twitter.com/LukeBornn/status/864856335191388162?ref_src=twsrc%5Etfw">May 17, 2017</a></blockquote>

Oh and most importantly to this post, I found no “satisfactory” implementation of radar charts for Python.

### Python implementations

Actually, mplsoccer (a library for soccer viz) has pretty good one, but that’s way more complicated than I needed (and requires a [new dependency](https://github.com/andrewRowlinson/mplsoccer/tree/master/examples), which I cannot introduce).

Good results may be achieved with [matplotlib](https://matplotlib.org/3.5.1/gallery/specialty_plots/radar_chart.html), but essential features, like the ability to represent quantities on different scales, are to be manually implemented.

[Stackexchange](https://datascience.stackexchange.com/questions/6084/how-do-i-create-a-complex-radar-chart) came to the rescue once again. Unfortunately, that did not work perfectly out-of-the-box: I suspect that is due to incompatibility with matplotlib version (running on `3.3.4`).

You may find the modified gist below, which keeps the essential set of functionalities and fixes a couple of issues which made the result poorly readable:

- added method `adjust_labels()`: labels are fixed (and readable…)
- ordering of grid labels is fixed

### Get full gist

<script src="https://gist.github.com/coffepowered/2e3829e2211219ea8736d421b05382bd.js"></script>
