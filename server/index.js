import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import projectsRouter from './routes/projects.js';
import permitsRouter from './routes/permits.js';
import pipelineRouter from './routes/pipeline.js';
import userContextRouter from './routes/userContext.js';
import chatRouter from './routes/chat.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Civil Engineering Permit API is running' });
});

// API Routes
app.use('/api/projects', projectsRouter);
app.use('/api/permits', permitsRouter);
app.use('/api/pipeline', pipelineRouter);
app.use('/api/user', userContextRouter);
app.use('/api/chat', chatRouter);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check available at http://localhost:${PORT}/health`);
});
