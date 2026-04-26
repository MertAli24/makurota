FROM node:18-slim

# Create app directory
WORKDIR /usr/src/app

# Install app dependencies (only production)
COPY package*.json ./
RUN npm ci --only=production

# Bundle app source
COPY . .

# Cloud Run expects the container to listen on $PORT
ENV PORT 8080
EXPOSE 8080

CMD ["node", "server.js"]
