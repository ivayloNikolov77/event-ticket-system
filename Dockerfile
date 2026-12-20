
FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY tsconfig.json ./
COPY apps ./apps
COPY packages ./packages

RUN npm ci

ARG SERVICE
ARG DATABASE_URL=postgresql://event_user:local_dev_password@localhost:5432/event_service

ENV SERVICE=${SERVICE}
ENV NODE_ENV=production

RUN if [ -f "apps/${SERVICE}/prisma/schema.prisma" ]; then \
      npm exec --workspace="${SERVICE}" -- prisma generate \
        --schema="prisma/schema.prisma"; \
    fi

CMD ["sh", "-c", "npm exec -- tsx apps/${SERVICE}/src/server.ts"]
