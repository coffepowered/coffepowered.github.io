+++
title = "1 - Movie sentiment review"
type = "blog"
date = 2017-10-31T21:28:43Z
image = "/img/blogs/pic10.jpg"
math = true
unlisted = true
+++

## Intro (feel free to skip this)

I feel like we are living in the golden age of Natural Language Processing (NLP). The [last 20 years](https://ruder.io/a-review-of-the-recent-history-of-nlp/index.html#20018multitasklearning) have seen the rise of Neural Language models, the creation and subsequent vast application of Word Embeddings and innovative Network architectures for Sequence Modeling and, last but not least, transformers.

If you did not get the detail of the previous paragraph, please bear with me. The motivation of this post is showing how a non-specialist (like me) can *today* build effective software that is able to “use” or interpret text written by humans. To our grandparents, [google would look like magic](https://en.wikipedia.org/wiki/Georgetown%E2%80%93IBM_experiment).

Here, I just scratch the surface of NLP models, by commenting [my colab notebook which demostrates](https://colab.research.google.com/drive/19r9OS9SoBJMXM9GqAXgu6UEZSLwAqoM1?usp=sharing) how to build a sentiment movie review app from the ground up exploiting Keras’ TextVectorization.

## Code

```python
for i in range(3):
    print(i)

print("hello")
```

### Code below

<details>
<summary>CLICK ME … code below</summary>

This text will be hidden

## yes, even hidden code blocks! (seems like bold title dont work here too)

```python
print("hello world!")
```

</details>

## Footnotes how to

$$\int_{a}^{b} x^2 dx$$

Here’s a simple footnote,[^1] and here’s a longer one.[^2].
Here another one with a mismatched numbering [^3]

### Inline eqn

The following is an inline equation $$\int x^3 dx$$

### Other publications

- [Dynamic Word Embeddings](https://studios.disneyresearch.com/2017/08/06/dynamic-word-embeddings/)

[^1]: This is the first footnote.
[^2]: Here’s one with multiple paragraphs and code.
    
    Indent paragraphs to include them in the footnote.
    
    `{ my code }`
    
    Add as many paragraphs as you like.
[^3]: This is a randome one

