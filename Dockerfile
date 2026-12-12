# ---------- Etapa 1: Build ----------
FROM node:20-alpine AS build
WORKDIR /app

# Copiar dependencias primero (aprovecha la caché de capas)
COPY package*.json ./
RUN npm ci

# Copiar el código y compilar en modo producción
COPY . .
RUN npm run build -- --configuration=production

# ---------- Etapa 2: Servidor web ----------
FROM nginx:alpine

# Configuración personalizada para SPA
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Archivos estáticos compilados desde la etapa anterior
COPY --from=build /app/dist/farmastock/browser /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
