import express from 'express';
import projectsRouter from './routes/projects.js';
import tasksRouter from './routes/tasks.js';
import chartsRouter from './routes/charts.js';

const app = express();
app.use(express.json());

app.use('/api/projects', projectsRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/projects', chartsRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Shire API on http://localhost:${PORT}`));
