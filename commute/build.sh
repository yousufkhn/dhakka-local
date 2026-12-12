#!/bin/sh
# Builds commute/index.html (one self-contained page) from the parts in commute/src.
cd "$(dirname "$0")"
{ cat src/00-head.html; for f in src/[0-9][0-9]-*.js; do printf '\n'; cat "$f"; done; printf '\n</script>\n</body>\n</html>\n'; } > index.html
echo "built index.html ($(wc -c < index.html) bytes)"
