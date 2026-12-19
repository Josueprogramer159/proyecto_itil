# TRAZA ITIL - Dockerfile para producción
# Multi-stage build para optimizar tamaño de imagen

# Etapa 1: Build del frontend
FROM node:24-alpine AS frontend-builder

WORKDIR /app/frontend-vue

# Copiar package files
COPY frontend-vue/package*.json ./

# Instalar dependencias
RUN npm ci

# Copiar código fuente
COPY frontend-vue/ ./
COPY shared /app/shared

# Build de producción
RUN npm run build

# Etapa 2: Preparar backend
FROM node:24-alpine AS backend-builder

WORKDIR /app/backend

# Copiar package files
COPY backend/package*.json ./

# Instalar dependencias
RUN npm ci --omit=dev

# Copiar código fuente
COPY backend/ ./

# Etapa 3: Imagen final
FROM node:24-alpine

# Metadata
LABEL maintainer="Traza ITIL Team"
LABEL version="5.0.0"
LABEL description="Sistema de Auditoría ITIL 4"

# Variables de entorno
ENV NODE_ENV=production
ENV PORT=8790
ENV TRAZA_DOCKER=1 TRAZA_LOCAL_ONLY=1

# Crear usuario no-root
RUN addgroup -g 1001 -S traza && \
    adduser -u 1001 -S traza -G traza

WORKDIR /app

# Copiar backend desde builder
COPY --from=backend-builder --chown=traza:traza /app/backend ./backend

# Copiar frontend compilado desde builder
COPY --from=frontend-builder --chown=traza:traza /app/frontend-vue/dist ./frontend-vue/dist

# Copiar archivos de configuración raíz
COPY --chown=traza:traza shared ./shared

# Crear directorios necesarios
RUN mkdir -p /app/backend/data && \
    chown -R traza:traza /app/backend/data

# Cambiar a usuario no-root
USER traza

# Exponer puertos
EXPOSE 8790
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "backend/health.cjs"]

CMD ["sh", "-c", "node backend/sql/install.cjs && exec node backend/server.cjs"]
