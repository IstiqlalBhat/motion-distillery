# Distillery in one box: the engine, the studio, and the agents that direct the films.
#   docker compose up        then open http://127.0.0.1:4321
ARG BASE=node:22-bookworm-slim
FROM ${BASE}
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg python3 python3-venv git ca-certificates chromium procps bubblewrap && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY engine/package.json engine/package-lock.json engine/requirements.txt engine/
RUN npm ci --prefix engine --no-audit --no-fund && npm install -g --no-audit --no-fund @anthropic-ai/claude-code@2.1.358 && npm cache clean --force \
 && python3 -m venv .venv && .venv/bin/pip install --no-cache-dir -q -r engine/requirements.txt
COPY . .
# Nothing runs as root. Codex's sandbox has to add folders to /app, so /app is open like /tmp: anyone may add, nobody may replace the engine.
# Films and the person's own accounts live on volumes, never in the image.
RUN useradd -m -u 1001 studio && mkdir -p /home/studio/.distillery films work && chown -R studio:studio /home/studio films work && chmod 1777 /app && ln -sf /app/scripts/chromium-box.sh /usr/local/bin/distill-chrome && chmod +x scripts/chromium-box.sh
USER studio
# An agent that cannot start fails the build, not the customer
RUN claude --version && node engine/node_modules/@openai/codex/bin/codex.js --version
ENV DISTILL_BOX=1 DISTILL_HOST=0.0.0.0 DISTILL_CHROME=/usr/local/bin/distill-chrome PATH=/app/.venv/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
EXPOSE 4321
HEALTHCHECK --interval=30s --start-period=15s CMD node -e "fetch('http://127.0.0.1:'+(process.env.DISTILL_PORT||4321)+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "engine/cli.mjs", "app"]
