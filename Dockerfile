# syntax=docker/dockerfile:1.7
ARG REGISTRY=docker.io

FROM ${REGISTRY}/python:3.14-slim-bookworm AS python
FROM ${REGISTRY}/node:24-bookworm-slim AS node

FROM ${REGISTRY}/buildpack-deps:bookworm AS base

COPY --from=python /usr/local/ /usr/local/
COPY --from=node /usr/local/ /usr/local/
COPY --from=node /opt/ /opt/

# Add app user/group! Clean packages and fix links! Check version! And install some extra packages!
RUN set -ex \
	&& groupadd -r app --gid=999 \
	&& useradd --system --create-home --home /app --gid 999 --uid=999 --shell /bin/bash app \
	&& rm -f /usr/local/bin/docker-entrypoint.sh \
	&& python --version \
	&& pip --version \
	&& node --version \
	&& yarn --version \
	&& python3 -m pip install 'psycopg2-binary==2.9.10' && python3 -m pip install 'Django==5.2' \
    && echo "OK"

# Pruner: generate the pruned `out/` tree (package.json + yarn.lock only) INSIDE
# docker, so a plain `docker compose build` is self-contained and needs no
# pre-run of `bin/prune.sh` on the host. (out/ is gitignored / never committed.)
FROM base AS pruner
WORKDIR /app
COPY --chown=app:app . /app
RUN bash ./bin/prune.sh

# Installer
FROM base AS installer

WORKDIR /app
# Copy pruned monorepo (only package.json + yarn.lock) from the pruner stage
COPY --from=pruner --chown=app:app /app/out /app
# Copy yarn berry
COPY --chown=app:app ./.yarn /app/.yarn
COPY --chown=app:app ./.yarnrc.yml /app/.yarnrc.yml
# Reproducible install against the committed yarn.lock (yarn 4.16.0, pinned via
# .yarnrc.yml yarnPath). --immutable fails the build if the lockfile would drift.
RUN --mount=type=cache,target=/usr/local/share/.cache/yarn \
    yarn install --immutable --inline-builds

# Builder
FROM base as builder

ARG TURBO_TEAM
ARG TURBO_TOKEN
ARG TURBO_API
ARG TURBO_REMOTE_ONLY=false
# Which app (+ its dependency closure) to build into the runtime image.
# Default: condo. Override to build a different app into its own image
# (e.g. BUILD_APP=@app/address-service) without rebuilding condo.
ARG BUILD_APP=@app/condo

WORKDIR /app
# Copy entire repo
COPY --chown=app:app . /app
# Copy previously installed packages
COPY --from=installer --chown=app:app /app /app

ENV TURBO_TEAM=$TURBO_TEAM
ENV TURBO_TOKEN=$TURBO_TOKEN
ENV TURBO_API=$TURBO_API
ENV TURBO_REMOTE_ONLY=$TURBO_REMOTE_ONLY
ENV BUILD_APP=$BUILD_APP

RUN echo "# Build time .env config!" >> /app/.env && \
	echo "COOKIE_SECRET=undefined" >> /app/.env && \
	echo "DATABASE_URL=undefined" >> /app/.env && \
	echo "REDIS_URL=undefined" >> /app/.env && \
	echo "FILE_FIELD_ADAPTER=local" >> /app/.env && \
	echo "NEXT_TELEMETRY_DISABLED=1" >> /app/.env && \
	echo "NODE_ENV=production" >> /app/.env

RUN chmod +x ./bin/run_condo_domain_tests.sh

# Build the app's dependency packages via turbo (cached across builds), then build
# the app itself with `keystone build` directly. For condo we deliberately SKIP the
# app's `build:static` step (a heavy Storybook build into public/ui, ~18 min, unused
# at runtime — the app imports @open-condo/ui/dist). address-service has no Storybook
# and no Next frontend, so its keystone build is fast.
RUN --mount=type=cache,target=/usr/local/share/.cache/yarn \
    --mount=type=cache,target=/app/.turbo \
    set -ex \
    && yarn turbo run build --filter="${BUILD_APP}^..." \
    && PHASE=build NODE_OPTIONS="--max_old_space_size=6144" yarn workspace "${BUILD_APP}" exec keystone build \
    && rm -rf /app/out \
    && rm -rf /app/.env  \
    && rm -rf /app/.config /app/.cache /app/.docker  \
    && ls -lah /app/

# Runtime container
FROM base
USER app:app
WORKDIR /app
COPY --from=builder --chown=app:app /app /app
# Create the local-file-storage dir as the `app` user so that when a named
# volume is mounted over it, the fresh volume inherits app (uid 999) ownership
# and the app can write uploads (otherwise mkdir/writes crash as root-owned).
RUN mkdir -p /app/__media
