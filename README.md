# RallyQ

A venue Point of Sale (POS) and Queue management system for Pickleball.

## Project Structure

This is a monorepo containing both the frontend and backend components:

- **[`frontend`](./frontend/)**: Vite + React single-page application.
- **[`backend`](./backend/)**: Node.js + Express API server with MongoDB integration.

## Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB (Running locally or a MongoDB Atlas URI)

### Installation

1. Clone the repository.
2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```
3. Install frontend dependencies:
   ```bash
   cd frontend
   npm install
   ```

### Running Locally

- **Backend**: Start the API server on `http://localhost:5000`
  ```bash
  cd backend
  npm run dev
  ```
- **Frontend**: Start the development server on `http://localhost:5173`
  ```bash
  cd frontend
  npm run dev
  ```

## Deployment

### Frontend (Vercel)
To deploy the frontend to Vercel:
1. Connect your GitHub repository to Vercel.
2. Choose `frontend` as the **Root Directory** under Project Settings.
3. Vercel will automatically detect the Vite configuration and apply the build command (`npm run build`) and output directory (`dist`).

### Backend
The backend can be deployed to services like Render, Railway, or Fly.io by pointing to the `backend` directory.
