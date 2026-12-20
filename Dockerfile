
FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY tsconfig.json ./
COPY apps ./apps
COPY packages ./packages

RUN npm ci

ARG SERVICE
ENV SERVICE=${SERVICE}
ENV NODE_ENV=production

RUN if [ -f "apps/${SERVICE}/prisma/schema.prisma" ]; then \
      npm exec --workspace="${SERVICE}" -- prisma generate \
        --schema="prisma/schema.prisma"; \
    fi

CMD ["sh", "-c", "npm exec -- tsx apps/${SERVICE}/src/server.ts"]
