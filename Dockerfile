# --- build ---
FROM node:22-alpine AS build
WORKDIR /app
# Installation à partir du fichier de verrouillage : versions identiques au poste de développement,
# et pas de résolution complète de l'arbre (npm 10 échoue sinon : « reading 'edgesOut' »).
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production
# Référencement : pages publiques lisibles sans JavaScript, sitemap.xml, robots.txt (adresse publique du site).
ARG SITE_URL=""
RUN SITE_URL="$SITE_URL" node --no-warnings scripts/seo-build.mjs

# --- runtime ---
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/kifaa/browser /usr/share/nginx/html
EXPOSE 80
