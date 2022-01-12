import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 4001);
const host = process.env.HOST ?? '0.0.0.0';

const { app } = createApp();

app.listen(port, host, () => {
  console.log(`[FormGuard UI] Listening on http://${host}:${port}`);
});
