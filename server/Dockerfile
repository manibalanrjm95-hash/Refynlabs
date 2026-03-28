FROM node:18-slim

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm install --only=production

COPY . ./

# Cloud Run injects the PORT environment variable.
ENV PORT 8080

EXPOSE 8080

CMD [ "node", "server.js" ]
