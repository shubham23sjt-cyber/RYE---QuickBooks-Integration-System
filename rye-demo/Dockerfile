FROM node:20-slim

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application source code
COPY . .

# Expose Vite development server port
EXPOSE 5173

# Start the dev server listening on all host interfaces
CMD ["npm", "run", "dev", "--", "--host"]
