#!/bin/sh
# Chrome cannot build its own sandbox inside a container. The container is the wall here.
exec /usr/bin/chromium --no-sandbox --disable-dev-shm-usage "$@"
