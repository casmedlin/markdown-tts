# Stage 1: Build the React Application
FROM node:20-alpine as build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Serve the build using Nginx
FROM nginx:stable-alpine
COPY --from=build /app/dist /usr/share/nginx/html

# Download FFmpeg core files to be served locally
WORKDIR /usr/share/nginx/html/ffmpeg
RUN wget https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js \
    && wget https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm

# Update Nginx config with TTS Proxy and Security Headers
RUN printf "server { \n\
    listen 80; \n\
    location / { \n\
        root /usr/share/nginx/html; \n\
        index index.html index.htm; \n\
        try_files \$uri \$uri/ /index.html; \n\
        add_header 'Cross-Origin-Embedder-Policy' 'require-corp'; \n\
        add_header 'Cross-Origin-Opener-Policy' 'same-origin'; \n\
    } \n\
    # Proxy TTS requests to bypass CORS and Domain blocking \n\
    location /tts-proxy/ { \n\
        rewrite ^/tts-proxy/(.*) /\$1 break; \n\
        proxy_pass https://translate.google.com/; \n\
        proxy_set_header User-Agent \"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36\"; \n\
        proxy_set_header Referer \"https://translate.google.com/\"; \n\
        proxy_ssl_server_name on; \n\
    } \n\
    location /ffmpeg/ { \n\
        alias /usr/share/nginx/html/ffmpeg/; \n\
        add_header 'Access-Control-Allow-Origin' '*'; \n\
    } \n\
}" > /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
