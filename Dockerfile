# Imagen de crece-tracking-api (SPEC 05). Se construye con `npm run docker:build`.

# --- Etapa build: compila TypeScript con las dependencias de desarrollo ---
FROM node:22-alpine AS build
WORKDIR /app

# .npmrc trae legacy-peer-deps=true, sin él npm ci falla con los peers de vitest.
COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# --- Etapa final: solo dependencias de producción y lo que se lee en tiempo de ejecución ---
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
# pdf.ts busca assets/fonts y el visor public/index.html a dos niveles de dist/<módulo>/.
COPY assets ./assets
COPY public ./public
# Valor por defecto. Montar otro archivo en /app/config/destinatarios.json lo reemplaza.
COPY config/destinatarios.json ./config/destinatarios.json

# var/ es donde MAIL_TRANSPORT=file escribe los .eml. Volumen opcional.
RUN mkdir -p var && chown node:node var

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" > /dev/null || exit 1

CMD ["node", "dist/main.js"]
