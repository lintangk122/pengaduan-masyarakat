FROM node:20

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps

# Install ngrok globally for Expo tunnel support
RUN npm install -g @expo/ngrok

COPY . .

# Expose Metro bundler port
EXPOSE 8082

CMD ["npx", "expo", "start", "--host", "lan", "--port", "8082"]
