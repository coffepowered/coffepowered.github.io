+++
title = "Short notes on namedtuples, NamedTuples and Data classes"
type = "blog"
date = 2021-01-11T21:28:43-05:00
description = "Datatypes for... data"
image = "/img/blogs/namedtuples-pexels-pixabay.jpg"
tags = ["python", "data-structures", "best-practices"]
categories = ["python"]
+++

Both dataclasses and tuples are based on the [attrs](https://www.attrs.org/en/stable/) project, the one Python Library [everybody needs](https://glyph.twistedmatrix.com/2016/08/attrs.html) and are fast object types ([factory methods](https://refactoring.guru/design-patterns/factory-method)) designed to simplify and reduce code.

## namedtuple and NamedTuple

- Both `immutable`
- Tuple-based (hence fast) but far [better](https://www.attrs.org/en/stable/why.html) than tuples
- **NamedTuple** is the typed version of **namedtuple**
- immutable, iterable, hashable, unpackable
- backward-compatible with **tuple** (e.g you can access a namedtuple by index)
- default arguments supported from Python 3.7+
- fast! C-based
- example [^1]

```python
Point = namedtuple('Point', 'x y')
pt1 = Point(1.0, 5.0)
pt2 = Point(2.5, 1.5)

from math import sqrt
# use index referencing
line_length = sqrt((pt1[0]-pt2[0])**2 + (pt1[1]-pt2[1])**2)
 # use tuple unpacking
x1, y1 = pt1
```

## Dataclasses

- Are `mutable`
- [post-init processing](https://docs.python.org/3/library/dataclasses.html) can be used to create fields depending on other fields or even to perform input validation[^2]
- all implementation is written in Python, so [slower](https://stackoverflow.com/questions/51671699/data-classes-vs-typing-namedtuple-primary-use-cases) wrt tuple-based data types
- Validation of types at runtime not supported natively (or [cumbersome](https://stackoverflow.com/questions/50563546/validating-detailed-types-in-python-dataclasses)) but easy with decorator [@enforce_typing](https://pypi.org/project/enforce-typing/)
- from Python 3.7
- are just regular Classes (e.g. inheritance) withot writing boilerplate code
- [inappropriate](https://www.python.org/dev/peps/pep-0557/#why-not-just-use-namedtuple) when API compatibility with tuples or dicts is requested
- [bonus](https://www.youtube.com/watch?v=T-TwcmT6Rcw&t=1390) PyCon talk, if you have time
- example[^3]

```python
from dataclasses import dataclass

@dataclass(unsafe_hash=True)
class InventoryItem:
    '''Class for keeping track of an item in inventory.'''
    name: str
    unit_price: float
    quantity_on_hand: int = 0

    def total_cost(self) -> float:
        return self.unit_price * self.quantity_on_hand
```

## Other fancy data types (not from the stdlib)

- [pydantic](https://pydantic-docs.helpmanual.io/): enforces type hints at runtime providing user-readable errors when data is invalid. Seems relatively popular.

```python
# sample input val via Regexp
from dataclasses import dataclass
import re
@dataclass
class Widget:
    id: int
    def __post_init__(self):
        id_condition = re.match(r"[0-9]{4}", str(self.id))
        if not id_condition:
            print(f"{self.id} doesn't follow pattern [0-9]{{4}}")
            raise CustomException
```

[^1]: [brief](https://stackoverflow.com/questions/2970608/what-are-named-tuples-in-python) explanation on stackoverlow
[^2]: ([source](https://www.reddit.com/r/learnpython/comments/bopmu8/use_input_validation_with_dataclasses/))
[^3]: [source](https://stackoverflow.com/questions/47955263/what-are-data-classes-and-how-are-they-different-from-common-classes)

