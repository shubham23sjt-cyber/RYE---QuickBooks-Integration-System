FROM node:20-slim

# Install system dependencies needed for native npm packages (e.g. bcrypt) and Prisma
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy prisma directory and generate client
COPY prisma ./prisma/
RUN npx prisma generate

# Copy the rest of the source code
COPY . .

# Build application
RUN npm run build

# Expose backend port
EXPOSE 3001

CMD ["npm", "run", "start:dev"]
