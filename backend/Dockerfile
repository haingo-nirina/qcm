# --- Build ---
FROM node:22-bookworm-slim AS build
WORKDIR /app
# URL factice : prisma.config.ts l'exige, mais « prisma generate » ne se connecte pas à la base
ENV DATABASE_URL=postgres://build:build@localhost:5432/build
COPY package.json yarn.lock ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN yarn install --frozen-lockfile
COPY . .
RUN yarn build

# --- Exécution ---
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scripts ./scripts
# Sources TS (dont le client Prisma généré) : requises par « yarn admin:creer » (tsx scripts/*.ts)
COPY --from=build /app/src ./src
COPY --from=build /app/package.json /app/prisma.config.ts /app/tsconfig.json ./
EXPOSE 3001
# Applique les migrations en attente puis démarre l'API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
