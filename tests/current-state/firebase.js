import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const PROJECT_ID = 'demo-love-letter';

// 瀏覽器用預設 app 名稱：登入狀態依 app 名稱保存，名稱固定才能在重新整理後還原。
// Node 測試在同一行程建立多位玩家，每位需要不同名稱。
const appName = typeof window === 'undefined' ? crypto.randomUUID() : undefined;

const app = initializeApp(
  {
    apiKey: 'demo',
    projectId: PROJECT_ID,
    databaseURL: `http://127.0.0.1:9672?ns=${PROJECT_ID}`,
  },
  appName,
);

const auth = getAuth(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9671', { disableWarnings: true });

const database = getDatabase(app);
connectDatabaseEmulator(database, '127.0.0.1', 9672);

const functions = getFunctions(app);
connectFunctionsEmulator(functions, '127.0.0.1', 9675);

export { app, auth, database, functions };
export default app;
