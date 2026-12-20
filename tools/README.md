# tools

`og-image.html` is the source of `images/og-image.jpg`, the picture shown when a link to the site is shared
(Facebook, iMessage, WhatsApp, X). To regenerate it after a change, from the repository root:

    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" --headless=new --hide-scrollbars \
      --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=5000 \
      --screenshot="$PWD/og.png" "file://$PWD/tools/og-image.html"
    magick og.png -strip -quality 90 images/og-image.jpg && rm og.png

Any Chromium browser works. Keep it 1200×630.
