+++
title = "CODE EXAMPLES"
type = "blog"
date = 2017-10-31T21:28:43-05:00
image = "/img/blogs/INTERNAL-code-samples.png"
d3 = true
unlisted = true
+++

Nullam et orci eu lorem consequat tincidunt vivamus et sagittis magna sed nunc rhoncus condimentum sem. In efficitur ligula tate urna. Maecenas massa sed magna lacinia magna pellentesque lorem ipsum dolor. Nullam et orci eu lorem consequat tincidunt. Vivamus et sagittis tempus.

## Title 2

Ciao ciao ciao come stai? Ciao ciao ciao come stai?

## A sample code block

```
# ... code
for i in range(1,5):
    print(i)

logger.log("Writing in python")
df = pd.DataFrame
logger.log("Writing in python")

logger.log("Writing in python")
```

## Try injecting js

DO NOT DELETE THIS EXAMPLE.

The following approach is inspired by [mr Hongtao](https://hongtaoh.com/en/2021/05/17/d3-in-hugo/), complemented by [this](https://xa1.at/hugo-include-html/) and [this for js embedding in static](https://cborchers.com/2020/12/08/how-to-include-javascript-in-your-hugo-website-or-blog-for-cool-applications/)

Hello, I am a stupid html

**Hello, again.**

 https://xa1.at/hugo-include-html/ 

Embedding js in html.

<div id="andreaDiv">
</div>

<script>
    const svg = d3.select("#andreaDiv")
                  .append("svg")
                  .attr("width", "550")
                  .attr("height", "100")
                  .style("background-color", "red")
                  .attr("id", "demo1")
 
    let rect = d3.select("#demo1")
                 .append("rect")
                 .attr("x", "200")
                 .attr("y", "20")
                 .attr("width", "100")
                 .attr("height", "70")
                 .attr("fill", "orange")
                 .attr("stroke", "blue")
                 .attr("stroke-width", "3px")
    let text = d3.select("#demo1").append("text")
                 .attr("x", "250")
                 .attr("y", "50")
                 .attr("font-size", "20px")
                 .attr("fill", "black")
                 .text("Hello Andrea!")
 </script>

## Inject js again, better

Embedding js in html, from an ext file.

<div id="andreaDiv2">
</div>

<script src="/js/jsinfile.js"></script>

  put in static folder
