#!/usr/bin/env python3
"""The Content-Security-Policy of every page the build emits (SECURITY.md).

GitHub Pages sets no headers of ours, so the policy goes into each page as <meta http-equiv="Content-Security-Policy">,
right after <meta charset>. Scripts and styles come from the site's own files only. A page that cannot load a file
of its own (404.html: GitHub Pages serves it at any path, so a relative src would miss) keeps its inline <script> and
<style> blocks and is allowed exactly those, by their sha256 hashes, which apply() computes, so editing such a
block cannot break the page. <script type="application/ld+json"> is data, never run, and needs no hash.

What a meta policy cannot do: frame-ancestors, report-uri/report-to and sandbox are ignored in <meta>, so clickjacking
protection would need a response header, which GitHub Pages does not let a site set.

  python3 engine/scripts/csp.py _site/index.html ...     # print whether each page carries the current policy
"""
import base64
import hashlib
import re
import sys

POLICY = ("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; "
          "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'")
META = re.compile(r'\s*<meta http-equiv="Content-Security-Policy"[^>]*>', re.I)
CHARSET = re.compile(r'([ \t]*)<meta charset="utf-8">', re.I)
INLINE = re.compile(r"<(script|style)\b([^>]*)>(.*?)</\1>", re.S | re.I)
DATA_TYPES = ("application/ld+json", "application/json")


def _hash(body):
    return "'sha256-" + base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode() + "'"


def policy_for(text):
    """POLICY plus the hashes of the page's own inline scripts and styles, if it has any."""
    scripts, styles = [], []
    for tag, attrs, body in INLINE.findall(META.sub("", text)):
        if tag.lower() == "script":
            if re.search(r"\bsrc\s*=", attrs, re.I):
                continue
            m = re.search(r'\btype\s*=\s*"([^"]*)"', attrs, re.I)
            if m and m.group(1).strip().lower() in DATA_TYPES:
                continue
            scripts.append(_hash(body))
        else:
            styles.append(_hash(body))
    out = POLICY
    if scripts:
        out = out.replace("script-src 'self'", "script-src 'self' " + " ".join(dict.fromkeys(scripts)))
    if styles:
        out = out.replace("style-src 'self'", "style-src 'self' " + " ".join(dict.fromkeys(styles)))
    return out


def meta_tag(policy=POLICY):
    return f'<meta http-equiv="Content-Security-Policy" content="{policy}">'


def apply(text):
    """The page with its policy right after <meta charset> (replacing an older one). Idempotent."""
    if not CHARSET.search(text):
        raise ValueError('no <meta charset="utf-8"> to put the Content-Security-Policy after')
    policy = policy_for(text)
    text = META.sub("", text)
    return CHARSET.sub(lambda m: m.group(0) + "\n" + m.group(1) + meta_tag(policy), text, count=1)


def check_page(text):
    """'' when the page carries the current policy (with the right hashes), else what is wrong."""
    found = META.findall(text)
    if len(found) != 1:
        return "no Content-Security-Policy" if not found else "more than one Content-Security-Policy"
    if apply(text) != text:
        return "the Content-Security-Policy is not the current one (rebuild: python3 engine/scripts/build.py)"
    return ""


if __name__ == "__main__":
    bad = 0
    for path in sys.argv[1:]:
        with open(path, encoding="utf-8") as f:
            err = check_page(f.read())
        print(f"{path}: {err or 'ok'}")
        bad += bool(err)
    sys.exit(1 if bad else 0)
