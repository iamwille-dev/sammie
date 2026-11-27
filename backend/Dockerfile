FROM registry:3.0.0 AS registry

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
RUN case "$TARGETARCH" in \
      amd64) asset=x86_64; checksum=c1d593d01551f2c9a3df5ca0a0be4385a839bd9b86d4a76e18d7b17d16559127 ;; \
      arm64) asset=arm64; checksum=fc0515857bc38e4ddd2d37a5ab03fb5959449c7b2d4ad759bcc1174ac0cad91b ;; \
      *) exit 1 ;; \
    esac \
    && curl -fsSL "https://github.com/google/go-containerregistry/releases/download/v0.20.6/go-containerregistry_Linux_${asset}.tar.gz" \
        -o /tmp/crane.tar.gz \
    && echo "$checksum  /tmp/crane.tar.gz" | sha256sum -c - \
    && tar -xzf /tmp/crane.tar.gz -C /usr/local/bin crane \
    && rm /tmp/crane.tar.gz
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
