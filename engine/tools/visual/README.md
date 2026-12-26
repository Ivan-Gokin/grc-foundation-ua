# Visual regression check

For changes that should not change how the site looks, such as cleaning up `engine/assets/css/site.css`: screenshot every view before and after, and compare pixel by pixel.

```
python3 engine/scripts/build.py && cp -r _site /tmp/before
python3 engine/tools/visual/shots.py /tmp/before /tmp/shots-before
# ... change the CSS, then:
python3 engine/scripts/build.py
python3 engine/tools/visual/shots.py _site /tmp/shots-after
python3 engine/tools/visual/diff.py /tmp/shots-before /tmp/shots-after
```

`shots.py` takes 20 routes in the light and dark theme at 1280 px and 390 px wide: 80 full-page screenshots, about seven minutes. Add `desktop` to take only 1280 px. Two runs on the same build give identical images. `diff.py` lists each screenshot that changed, with the box of changed pixels, or changed height.

It needs Playwright for Python (`pip install playwright`) and Google Chrome at `/usr/bin/google-chrome`, or another Chrome given by `CHROME=<path>`.
