import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';

const PROJECT_ID = 'demo-love-letter';

const app = initializeApp(
  {
    apiKey: 'demo',
    projectId: PROJECT_ID,
    databaseURL: `http://127.0.0.1:9672?ns=${PROJECT_ID}`,
  },
  crypto.randomUUID(),
);

const auth = getAuth(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9671', { disableWarnings: true });

const database = getDatabase(app);
connectDatabaseEmulator(database, '127.0.0.1', 9672);

export { app, auth, database };
export default app;
