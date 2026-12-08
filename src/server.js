import { createServer } from 'node:http';
import { app } from './app.js';
import { initSocket } from './socket/index.js';

const port = Number(process.env.PORT) || 3000;
const server = createServer(app);
const io = initSocket(server);
app.set('io', io);

server.listen(port, () => {
  console.log(`TaskFlow API: http://localhost:${port}  (Swagger: /api-docs, health: /health)`);
});
