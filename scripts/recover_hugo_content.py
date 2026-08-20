#!/usr/bin/env python3
"""Convert raw HTML inside Hugo markdown posts into clean Hugo Markdown."""

from __future__ import annotations

import glob
import html
import os
import re
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString, Tag


def clean_html_entities_in_text(text: str) -> str:
    text = text.replace('&ldquo;', '"').replace('&rdquo;', '"')
    text = text.replace('&lsquo;', "'").replace('&rsquo;', "'")
    text = text.replace('&ndash;', '–').replace('&mdash;', '—')
    text = text.replace('&hellip;', '…')
    text = text.replace('&#123;&#123;', '{{').replace('&#125;&#125;', '}}')
    text = text.replace('&nbsp;', ' ')
    text = text.replace('&#160;', ' ')
    text = text.replace('&#34;', '"').replace('&#39;', "'")
    text = html.unescape(text)
    return text


def convert_node(node, list_depth=0, in_blockquote=False):
    if isinstance(node, NavigableString):
        text = str(node)
        text = text.replace('&#123;&#123;', '{{').replace('&#125;&#125;', '}}')
        return text

    if not isinstance(node, Tag):
        return ""

    # Preserve special raw HTML tags
    if node.name in ['script', 'iframe', 'style', 'link']:
        return f"\n\n{str(node)}\n\n"

    if node.name == 'div':
        classes = node.get('class', [])
        if 'highlight' in classes:
            table = node.find('table')
            code_tag = node.find('code')
            lang = ""
            if code_tag:
                for c in code_tag.get('class', []):
                    if c.startswith('language-'):
                        lang = c.replace('language-', '')
                if not lang and code_tag.has_attr('data-lang'):
                    lang = code_tag['data-lang']

            if lang in ['py', 'python3']:
                lang = 'python'
            elif lang in ['js', 'javascript']:
                lang = 'javascript'
            elif lang in ['sh', 'bash', 'shell']:
                lang = 'bash'
            elif lang in ['sql']:
                lang = 'sql'

            code_text = ""
            if table:
                tds = table.find_all('td')
                if len(tds) >= 2:
                    code_td = tds[1]
                    code_pre = code_td.find('pre')
                    if code_pre:
                        code_text = code_pre.get_text()
            elif code_tag:
                code_text = code_tag.get_text()
            elif node.find('pre'):
                code_text = node.find('pre').get_text()

            code_text = clean_html_entities_in_text(code_text).rstrip()
            return f"\n\n```{lang}\n{code_text}\n```\n\n"

        if 'footnotes' in classes or node.get('role') == 'doc-endnotes':
            return ""

        node_id = node.get('id', '')
        if node_id and any(kw in node_id.lower() for kw in ['chart', 'div', 'd3', 'canvas', 'andrea', 'bar', 'test']):
            return f"\n\n{str(node)}\n\n"

        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children)
        return inner

    if node.name == 'pre':
        code_tag = node.find('code')
        lang = ""
        if code_tag:
            for c in code_tag.get('class', []):
                if c.startswith('language-'):
                    lang = c.replace('language-', '')
            if not lang and code_tag.has_attr('data-lang'):
                lang = code_tag['data-lang']
            code_text = code_tag.get_text()
        else:
            code_text = node.get_text()
        code_text = clean_html_entities_in_text(code_text).rstrip()
        return f"\n\n```{lang}\n{code_text}\n```\n\n"

    if node.name in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
        level = int(node.name[1])
        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children).strip()
        inner = clean_html_entities_in_text(inner)
        return f"\n\n{'#' * level} {inner}\n\n"

    if node.name == 'p':
        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children).strip()
        if not inner:
            return ""
        return f"\n\n{inner}\n\n"

    if node.name in ['strong', 'b']:
        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children)
        if not inner.strip():
            return inner
        return f"**{inner}**"

    if node.name in ['em', 'i']:
        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children)
        if not inner.strip():
            return inner
        return f"*{inner}*"

    if node.name in ['del', 's']:
        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children)
        if not inner.strip():
            return inner
        return f"~~{inner}~~"

    if node.name == 'code':
        inner = node.get_text()
        inner = clean_html_entities_in_text(inner)
        return f"`{inner}`"

    if node.name == 'sup':
        if node.has_attr('id') and node['id'].startswith('fnref:'):
            fn_id = node['id'].replace('fnref:', '')
            return f"[^{fn_id}]"
        a_tag = node.find('a')
        if a_tag and a_tag.has_attr('href') and a_tag['href'].startswith('#fn:'):
            fn_id = a_tag['href'].replace('#fn:', '')
            return f"[^{fn_id}]"
        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children)
        return f"<sup>{inner}</sup>"

    if node.name == 'a':
        href = node.get('href', '')
        if 'footnote-backref' in node.get('class', []):
            return ""
        inner = "".join(convert_node(c, list_depth, in_blockquote) for c in node.children).strip()
        if not inner:
            return href
        return f"[{inner}]({href})"

    if node.name == 'img':
        src = node.get('src', '')
        alt = node.get('alt', '')
        alt = clean_html_entities_in_text(alt)
        return f"\n\n![{alt}]({src})\n\n"

    if node.name == 'figure':
        img = node.find('img')
        figcaption = node.find('figcaption')
        if img:
            src = img.get('src', '')
            alt = img.get('alt', '')
            alt = clean_html_entities_in_text(alt)
            caption = figcaption.get_text().strip() if figcaption else ""
            caption = clean_html_entities_in_text(caption)
            if caption:
                return f"\n\n![{alt}]({src} \"{caption}\")\n\n"
            return f"\n\n![{alt}]({src})\n\n"
        return str(node)

    if node.name == 'blockquote':
        classes = node.get('class', [])
        if 'twitter-tweet' in classes:
            return f"\n\n{str(node)}\n\n"
        inner = "".join(convert_node(c, list_depth, in_blockquote=True) for c in node.children).strip()
        lines = inner.splitlines()
        quoted = "\n".join(f"> {l}" if l else ">" for l in lines)
        return f"\n\n{quoted}\n\n"

    if node.name == 'ul':
        items = []
        for c in node.children:
            if c.name == 'li':
                item_content = "".join(convert_node(sub, list_depth + 1, in_blockquote) for sub in c.children).strip()
                indent = "  " * list_depth
                li_lines = item_content.splitlines()
                if li_lines:
                    first_line = f"{indent}- {li_lines[0]}"
                    rest_lines = [f"{indent}  {l}" for l in li_lines[1:]]
                    items.append("\n".join([first_line] + rest_lines))
        return "\n\n" + "\n".join(items) + "\n\n"

    if node.name == 'ol':
        items = []
        idx = 1
        for c in node.children:
            if c.name == 'li':
                item_content = "".join(convert_node(sub, list_depth + 1, in_blockquote) for sub in c.children).strip()
                indent = "  " * list_depth
                li_lines = item_content.splitlines()
                if li_lines:
                    first_line = f"{indent}{idx}. {li_lines[0]}"
                    rest_lines = [f"{indent}   {l}" for l in li_lines[1:]]
                    items.append("\n".join([first_line] + rest_lines))
                idx += 1
        return "\n\n" + "\n".join(items) + "\n\n"

    if node.name == 'hr':
        return "\n\n---\n\n"

    if node.name == 'details':
        summary = node.find('summary')
        summary_text = summary.get_text().strip() if summary else "Details"
        summary_text = clean_html_entities_in_text(summary_text)
        inner_elements = [c for c in node.children if c != summary]
        inner_content = "".join(convert_node(c, list_depth, in_blockquote) for c in inner_elements).strip()
        return f"\n\n<details>\n<summary>{summary_text}</summary>\n\n{inner_content}\n\n</details>\n\n"

    return "".join(convert_node(c, list_depth, in_blockquote) for c in node.children)


def extract_footnotes(soup):
    footnotes_dict = {}
    fn_div = soup.find('div', class_='footnotes') or soup.find(attrs={'role': 'doc-endnotes'})
    if fn_div:
        for li in fn_div.find_all('li'):
            fn_id = li.get('id', '').replace('fn:', '')
            for backref in li.find_all('a', class_='footnote-backref'):
                backref.decompose()
            converted_parts = []
            for c in li.children:
                part = convert_node(c).strip()
                if part:
                    converted_parts.append(part)
            fn_content = "\n\n".join(converted_parts)
            fn_content = clean_html_entities_in_text(fn_content)
            lines = fn_content.splitlines()
            if lines:
                first = lines[0]
                rest = [f"    {l}" for l in lines[1:]]
                formatted = "\n".join([first] + rest)
                footnotes_dict[fn_id] = formatted
    return footnotes_dict


def convert_full_post(text: str) -> str:
    parts = text.split('+++')
    if len(parts) < 3:
        return text
    fm = parts[1]
    body = '+++'.join(parts[2:])

    body = body.replace('&#123;&#123;', '{{').replace('&#125;&#125;', '}}')

    soup = BeautifulSoup(body, 'html.parser')
    footnotes = extract_footnotes(soup)
    fn_div = soup.find('div', class_='footnotes') or soup.find(attrs={'role': 'doc-endnotes'})
    if fn_div:
        fn_div.decompose()

    converted = "".join(convert_node(c) for c in soup.children)

    # Post processing cleanup
    converted = re.sub(r'\n{3,}', '\n\n', converted).strip()

    # Clean math entities inside equations: e.g. q&rsquo; -> q'
    def clean_math(match):
        m = match.group(0)
        m = clean_html_entities_in_text(m)
        return m

    converted = re.sub(r'\$\$[\s\S]*?\$\$', clean_math, converted)
    converted = re.sub(r'\$[^\$\n]+\$', clean_math, converted)

    if footnotes:
        converted += '\n\n'
        for k, v in footnotes.items():
            converted += f'[^{k}]: {v}\n'

    has_math = bool(re.search(r'\$\$|\$[^\$]+\$', converted))
    fm_clean = fm
    if has_math and 'math = true' not in fm_clean:
        lines = fm_clean.strip().splitlines()
        lines.append('math = true')
        fm_clean = '\n' + '\n'.join(lines) + '\n'

    return '+++' + fm_clean + '+++\n\n' + converted + '\n'


def main():
    root = Path("/Users/andrea/ProjectsPersonal/coffepowered.github.io")
    content_dir = root / "content"
    
    posts = sorted(list((content_dir / "blogs").glob("*.md")) + [content_dir / "su-questo-sito.md"])
    converted_count = 0
    
    for p in posts:
        if p.name.endswith('_index.md') or p.name == 'feature-showcase-test.md':
            continue
        src = p.read_text(encoding="utf-8")
        result = convert_full_post(src)
        p.write_text(result, encoding="utf-8")
        converted_count += 1
        print(f"Converted {p.name} ({len(src)} -> {len(result)} bytes)")

    print(f"\nSuccessfully converted {converted_count} files to Markdown!")


if __name__ == '__main__':
    main()
