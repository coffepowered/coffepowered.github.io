+++
title = "What's all that for? Thinking of the BTC energy consumptions"
type = "blog"
date = 2023-01-10T21:28:43-05:00
description = "A self-evident bar plot."
image = "/img/blogs/polar-bear.jpg"
tags = ["energy", "climate", "bitcoin", "data-viz", "d3js"]
categories = ["opinions"]
d3 = true
twitter = true
+++

## I can remember the snow

Born on the cusp of the 90s, I was privileged to witness a period of great optimism and progress. The winds of freedom and democracy seemed to be blowing strong, and economies were thriving. One particularly noteworthy achievement from this time was the establishment of the [Montreal Protocol](https://www.unep.org/ozonaction/who-we-are/about-montreal-protocol), a treaty designed to phase out ozone-depleting substances, a move that has proven highly successful.

I have fond memories of being a child during this time, including TV commercials[^1] that highlighted the importance of protecting polar bears. Even after all these years, the imagery of these ads stays with me, and their message continues to resonate, a testament to their powerful impact.

Fast forward to today, and the image of a polar bear[^2] is inextricably linked in my mind with the rapidly melting snow in the Alps. The disappearance of this iconic species is a stark reminder of the dire consequences of climate change, not just for polar bears, but for humanity as a whole.

What’s at stake is, if not the whole humankind, at least our civilization as we know it. I  feel like we’re starting to be conscious about that, just not enough.

<blockquote class="twitter-tweet"><p dir="ltr" lang="en">Across the Italian Alps, we have about 1/3 of water in snow compared to recent years. Why? Besides low precipitation, December 2022 was very warm. As a result, our real-time tools show that snow started melting in mid-December – well before spring and so much earlier than usual! <a href="https://t.co/zHBW2m4hhi">pic.twitter.com/zHBW2m4hhi</a></p>— CIMA Research Foundation (@CIMAFoundation) <a href="https://twitter.com/CIMAFoundation/status/1612438324555448321?ref_src=twsrc%5Etfw">January 9, 2023</a></blockquote>

## Be aware of the energy we consume

Clean energy is a very scarce resource but for many people in developing countries, it’s crucial for improving living standards. Unfortunately, the most easily available sources of energy are not only major contributors to CO2 emissions, but also very polluting.

To combat this issue, we need to make the most of every single KWh we produce and be more efficient with our energy usage. Simple actions like saving energy at home, limiting car and plane trips, and turning down the AC can help, but they’re not enough. We need to work together and make others more aware of the importance of energy conservation.

Personally, I’m starting by taking a closer look at the electricity consumption of the bitcoin network. My opinion is that you should [stay away from BTC](https://www.youtube.com/watch?v=-7_ET84mLUU&ab_channel=Grist). What’s important is that energy is a finite resource, and BTC uses a lot of it.

## Comparisons for the BTC energy consumption

The Bitcoin network has an incredibly high energy usage. In 2022, it’s estimated to have consumed around 107 TWh of electricity[^3]. That’s up from 105 TWh the previous year, and a staggering 7-fold increase from 2017 when it consumed just 15 TWh.

But how does that consumption compare to other things we do on planet Earth? Well, two countries with populations of over 5 million each, Ireland and Denmark, generated about 30 TWh of electricity in 2021. That means the energy consumed by the Bitcoin network could power the energy generation for about 15 million people.

And even if we were to use renewable energy to power the Bitcoin network, it’s still a lot, since the renewable energy that would be used to power it would be subtracted to other uses. In 2019, geothermal energy generation amounted to 91 TWh and solar PV generated 689 TWh. Even with rapid growth in solar PV generation, reaching 823 TWh in 2020, it’s still not enough to power the Bitcoin network, which currently uses the equivalent of more than 1/8 of the world’s PV production.

Even if these are just back-of-the-envelope estimates: sometimes import electric energy from neighbors, but even accounting for that, the situation doesn’t change much. The bottom line is that the energy consumption of the Bitcoin network is significant and worth considering: let me go one step further to help you understand the magnitude of this energy consumption in relation to other fundamental uses.

## Comparisons to energy used to grow wheat: questionable yet impressive

Let’s break down the numbers to see just how much energy it would take to give every person on earth 10 kilograms of wheat. It has been estimated that to produce 1 ton of wheat, one needs about 4300 KWh [^4]. According to estimates, in the US, it takes about 4300 KWh to produce one ton of wheat. Keep in mind that this number can vary depending on factors like soil conditions and the amount of energy used for things like labor, machinery, and transportation. But if we do the math, providing 10 Kg of wheat to every one of the 1.3 billion people on earth would require a whopping 56 TWh of energy. That’s almost half the amount of electric energy used by the BTC in a single year.

Now, it’s worth noting that this comparison may not be entirely fair, since we’re talking about primary energy (like diesel fuel) compared to electric energy. As of 2023, you need to refill a tractor with fuel and need fossil gas to synthesize fertilzers. But the point is that energy consumption is a big deal.

As we continue to consume more energy, it’s important to remember that in all forms, energy plays a vital role in improving our lives, but today in our survival too. We must be mindful of the impact that our energy consumption has on the planet, as we cannot afford to make our world uninhabitable in the pursuit of digital currencies.

The **purple** bars in the plot below also include calculations for meat, for which energy inputs are even more difficult to quantify.

## Conclusion

I think the plot is self-explanatory: we cannot afford BTC, more specifically proof-of-work cryptocurrencyies. Not only they use a disproportionate amount of electric energy now, but can pave the way for “[nightmare scenarios](https://www.theguardian.com/technology/2022/mar/29/bitcoin-reduce-energy-consumption-climate-groups)” in energy usage.

If you believe in cryptos, you may probably want to use proof-of-stake ones. More importantly, if you live on planet earth you should make everybody aware that BTC is just bad for us.

<div id="BarDiv"></div>

<script src="/js/2023-01_btc_energy/btc_plot.js"></script>

<link href="https://fonts.googleapis.com/css?family=Roboto+Condensed:400,400i,700,700i" rel="stylesheet"/>

<link href="https://fonts.googleapis.com/css?family=Open+Sans:400,400i,700,700i" rel="stylesheet"/>

<link href="https://fonts.googleapis.com/css?family=Anonymous+Pro:400,400i,700,700i" rel="stylesheet"/>

<style>
    .font_a { font-family: "Roboto Condensed"; color:"blue"}
    .font_b { font-family: "Open Sans"; color:"black" }
    .font_c { font-family: "Anonymous Pro"; color:"darkred" }
    .y_ax_font {font: 14px; font-family: "Roboto Condensed"; color:"blue"}
</style>

[^1]: something like [this](https://www.youtube.com/watch?v=Fj8IQX693v4). Hard to believe, YouTube did not exist back then so as a kid you’d watch tv instead.
[^2]: Credits for the top image goes to [Cristopher Michel](https://www.flickr.com/photos/cmichel67/19439651629/in/photostream/).
[^3]: estimate from the [Cambridge Bitcoin Electricity Consumption index](https://ccaf.io/cbeci/index)
[^4]: see this [publication](https://www.researchgate.net/figure/Energy-inputs-of-wheat-production-per-hectare-in-the-United-States_tbl3_26575685). I just took care of converting 10765000 kcal to KWh.

