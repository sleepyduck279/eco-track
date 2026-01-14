# Eco Track - Energy Management Application

##  Setup Instructions

### 1. Install MongoDB

Download and install from [MongoDB Download Center](https://www.mongodb.com/try/download/community)

### 2. Backend Setup

```bash
# Create project directory
mkdir eco-track && cd eco-track
mkdir server && cd server

# Initialize npm
npm init -y

# Install dependencies
npm install express mongoose cors dotenv jsonwebtoken bcryptjs

# Install dev dependencies
npm install --save-dev @types/express @types/node @types/cors @types/jsonwebtoken @types/bcryptjs typescript ts-node nodemon

# Create src directory
mkdir src

# Copy server.ts into src/server.ts
# Copy tsconfig.json to project root
# Create .env file
```

**Create `.env` file:**
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/ecotrack
JWT_SECRET=your-super-secret-jwt-key-change-in-production
ENERGY_RATE=0.12
CARBON_FACTOR=0.92
```

**Update package.json scripts:**
```json
{
  "scripts": {
    "dev": "nodemon --exec ts-node src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js"
  }
}
```

### 3. Frontend Setup

```bash
# Navigate to project root
cd ..

# Create React app
npx create-react-app client --template typescript
cd client

# Install dependencies
npm install recharts lucide-react

# Install Tailwind CSS
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

**Configure Tailwind (tailwind.config.js):**
```javascript
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

**Add to src/index.css:**
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

**Replace src/App.tsx with the React component provided**

### 4. Running the Application

**Terminal 1 - Start MongoDB**
```bash
mongod
```

**Terminal 2 - Start Backend:**
```bash
cd server
npm run dev
```

**Terminal 3 - Start Frontend:**
```bash
cd client
npm start
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
