FROM registry:3.0.0 AS registry
FROM gcr.io/go-containerregistry/crane:v0.20.6 AS crane

FROM debian:bookworm-slim AS build
ARG TARGETARCH
ARG ENCORE_VERSION=1.58.10
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl git \
    && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /opt/encore \
    && curl -fsSL "https://d2f391esomvqpi.cloudfront.net/encore-${ENCORE_VERSION}-linux_${TARGETARCH}.tar.gz" \
        -o /tmp/encore.tar.gz \
    && tar -xzf /tmp/encore.tar.gz -C /opt/encore \
    && rm /tmp/encore.tar.gz
ENV PATH="/opt/encore/bin:${PATH}"

# Export the Encore image through a registry confined to this build step.
COPY --from=registry /bin/registry /usr/local/bin/registry
COPY --from=crane /ko-app/crane /usr/local/bin/crane
COPY deploy/build-backend.sh /usr/local/bin/build-backend
COPY backend/encore.app backend/go.mod /src/
COPY backend/status /src/status
WORKDIR /src
RUN sh /usr/local/bin/build-backend "${TARGETARCH}"

FROM busybox:1.37
COPY --from=build /out/ /
ENV ENCORE_INFRA_CONFIG_PATH=/encore/infra.config.json PORT=8080
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/artifacts/0/build/encore_app_out"]
