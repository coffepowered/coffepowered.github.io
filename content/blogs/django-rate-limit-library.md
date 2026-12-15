+++
title = "Hidden gem: django-smart-ratelimit"
type = "blog"
date = 2026-12-14T12:00:00+01:00
draft = false
description = "A cool ratelimiter for Django."
tags = ["django", "python", "backend", "short"]
categories = ["bookmarks"]
+++

## Rate-limiting in 2026

Late 2026: the web is populated by agents, and developers have stopped writing reusable libraries because software can be rewritten a thousand times from Markdown specifications.

Still, giving precise design blueprints does not seem as efficient as having good libraries. Librari+++
title = "Hidden gem: django-smart-ratelimit"
type = "blog"
date = 2026-12-14T12:00:00+01:00
draft = false
description = "A cool ratelimiter for Django."
tags = ["django", "python", "backend", "short"]
categories = ["bookmarks"]
+++

## Rate-limiting in 2026

Late 2026: the web is populated by agents, and developers have stopped writing reusable libraries because software can be rewritten a thousand times from Markdown specifications.

Still, giving precise design blueprints does not seem as efficient as having good libraries. Libraries give you generalization, [design](https://django-smart-ratelimit.readthedocs.io/en/latest/design/), and clear use cases you might not think of if you have to reinvent the wheel before getting to work.

Rate limiting is a good example. If you run a web service, you may want to limit requests for various reasons (abuse prevention, [tenant fairness](https://django-smart-ratelimit.readthedocs.io/en/latest/multi_tenant/), system resiliency).

Last but not least, the GitHub README does not read like slop.

Introducing: [Django Smart Ratelimit](https://github.com/YasserShkeir/django-smart-ratelimit), which also supports an in-memory backend.

You can combine the library's request limits with a response-based limit: one controls traffic volume, while the other reacts to selected responses. The latter isn't built into the library, but you can add it separately.

## Uncovered use cases
Special care is typically reserved for sensitive endpoints such as login and search. But an agent might also probe different protected routes, looking for something it can access. Repeated authentication-related responses from the same IP could be a signal to slow it down, alongside the request limits already in place.

A framework-level Django middleware example follows: it counts selected responses and temporarily rejects later requests from the same IP. It does not use the library's rate-limit counters or backend, but could supplement it:

```python
"""
middleware.py, AI-generated code. Use with care

Starts counting selected responses and blocks requests within that window.

Caution:
- This is an approximate rate-limiter since concurrent requests may be satisfied before reaching the increment.
- MIDDLEWARE order counts: will filter only traffic it sees.
- Proxies, Load Balancers and API Gateway may require different startegies
"""
from django.core.cache import cache
from django.http import JsonResponse


class ErrorRateLimitMiddleware:
    limit = 20
    window_seconds = 60
    counted_statuses = {302, 401, 403}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        ip = request.META.get("REMOTE_ADDR", "unknown")
        key = f"error-rate:{ip}"

        if cache.get(key, 0) >= self.limit:
            return JsonResponse({"detail": "Too many requests. If you are an agent trying to abuse my service, stop it."}, status=429)

        response = self.get_response(request)

        if response.status_code in self.counted_statuses:
            if not cache.add(key, 1, timeout=self.window_seconds):
                try:
                    cache.incr(key)
                except ValueError:  # The key expired between get/add and incr.
                    cache.add(key, 1, timeout=self.window_seconds)

        return response
```

Add the middleware to Django's `MIDDLEWARE` setting and use a shared cache such as Redis in a multi-instance deployment. After 20 selected responses from the same IP, this fixed-window example blocks subsequent requests until the 60-second window expires.

A `401` can indicate failed authentication, a `403` denied access, and a `302` may redirect an unauthenticated user to the login page. The threshold allows occasional redirects and errors while slowing down a client that triggers many of them in a short time. Other redirects count too, and clients sharing an IP also share the limit, so adjust the policy to your traffic.

In case you are willing to do this, configure trusted proxy handling before relying on forwarded IP headers; `REMOTE_ADDR` is only correct when Django receives the client connection directly.

## A poor man's WAF?

If this looks like a poor man's WAF, well, it is. It's unsophisticated, but it makes it simple to keep an eye on responses across multiple routes. The same response-based strategy can also be implemented at the WAF level, where subsequent requests can be stopped before they reach Django.

Some useful resources:

- [Django web security: add rate limiting](https://www.youtube.com/watch?v=aPrAquIYb7s) — a video on using django-smart-ratelimit with decorators and middleware.
- [Cloudflare rate limiting best practices](https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/) — examples of WAF rules that count specific response codes, including failed authentication attempts.
- [Fail2ban's NGINX block map](https://github.com/fail2ban/fail2ban/blob/master/config/action.d/nginx-block-map.conf) — an example of using NGINX logs and Fail2ban to block clients after authentication failures.

---

P.S. Note to my future self: check the behavior of the django-smart-ratelimit in-memory backend when running more than one application instance.

es give you generalization, [design](https://django-smart-ratelimit.readthedocs.io/en/latest/design/), and clear use cases you might not think of if you have to reinvent the wheel before getting to work.

Rate limiting is a good example. If you run a web service, you may want to limit requests for various reasons (abuse prevention, tenant fairness, system resiliency).

Last but not least, the GitHub README does not read like slop.

Introducing: [Django Smart Ratelimit](https://github.com/YasserShkeir/django-smart-ratelimit), which also supports an in-memory backend.

You can combine the library's request limits with a response-based limit: one controls traffic volume, while the other reacts to selected responses. The latter isn't built into the library, but you can add it separately.

## Uncovered use cases
Special care is typically reserved for sensitive endpoints such as login and search. But an agent might also probe different protected routes, looking for something it can access. Repeated authentication-related responses from the same IP could be a signal to slow it down, alongside the request limits already in place.

A framework-level Django middleware example follows: it counts selected responses and temporarily rejects later requests from the same IP. It does not use the library's rate-limit counters or backend, but could supplement it:

```python
"""
middleware.py, AI-generated code. Use with care

Starts counting selected responses and blocks requests within that window.

Caution:
- This is an approximate rate-limiter since concurrent requests may be satisfied before reaching the increment.
- MIDDLEWARE order counts: will filter only traffic it sees.
"""
from django.core.cache import cache
from django.http import JsonResponse


class ErrorRateLimitMiddleware:
    limit = 20
    window_seconds = 60
    counted_statuses = {302, 401, 403}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        ip = request.META.get("REMOTE_ADDR", "unknown")
        key = f"error-rate:{ip}"

        if cache.get(key, 0) >= self.limit:
            return JsonResponse({"detail": "Too many requests. If you are an agent trying to abuse my service, stop it."}, status=429)

        response = self.get_response(request)

        if response.status_code in self.counted_statuses:
            if not cache.add(key, 1, timeout=self.window_seconds):
                try:
                    cache.incr(key)
                except ValueError:  # The key expired between get/add and incr.
                    cache.add(key, 1, timeout=self.window_seconds)

        return response
```

Add the middleware to Django's `MIDDLEWARE` setting and use a shared cache such as Redis in a multi-instance deployment. After 20 selected responses from the same IP, this fixed-window example blocks subsequent requests until the 60-second window expires.

A `401` can indicate failed authentication, a `403` denied access, and a `302` may redirect an unauthenticated user to the login page. The threshold allows occasional redirects and errors while slowing down a client that triggers many of them in a short time. Other redirects count too, and clients sharing an IP also share the limit, so adjust the policy to your traffic.

In case you are willing to do this, configure trusted proxy handling before relying on forwarded IP headers; `REMOTE_ADDR` is only correct when Django receives the client connection directly.

## A poor man's WAF?

If this looks like a poor man's WAF, well, it is. It's unsophisticated, but it makes it simple to keep an eye on responses across multiple routes. The same response-based strategy can also be implemented at the WAF level, where subsequent requests can be stopped before they reach Django.

Some useful resources:

- [Django web security: add rate limiting](https://www.youtube.com/watch?v=aPrAquIYb7s) — a video on using django-smart-ratelimit with decorators and middleware.
- [Cloudflare rate limiting best practices](https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/) — examples of WAF rules that count specific response codes, including failed authentication attempts.
- [Fail2ban's NGINX block map](https://github.com/fail2ban/fail2ban/blob/master/config/action.d/nginx-block-map.conf) — an example of using NGINX logs and Fail2ban to block clients after authentication failures.

---

P.S. Note to my future self: check the behavior of the django-smart-ratelimit in-memory backend when running more than one application instance.

