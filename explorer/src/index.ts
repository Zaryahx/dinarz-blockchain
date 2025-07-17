import express from 'express';
import path from 'path';
import compression from 'compression';
import helmet from 'helmet';
import morgan from 'morgan';
import * as dotenv from 'dotenv';
import { ExplorerService } from './services/explorer.service';
import { setupRoutes } from './routes';

dotenv.config();

const app = express();
const PORT = process.env.EXPLORER_PORT || 8337;

const explorerService = new ExplorerService(
  process.env.POW_ENDPOINT || 'http://localhost:8334',
  process.env.POS_ENDPOINT || 'http://localhost:9334',
  process.env.BRIDGE_ENDPOINT || 'http://localhost:8335'
);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

app.use(helmet({
  contentSecurityPolicy: false,
}));
app.use(compression());
app.use(morgan('combined'));
app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

setupRoutes(app, explorerService);

app.listen(PORT, () => {
  console.log(`Dinarz Blockchain Explorer running on http://localhost:${PORT}`);
  explorerService.startCaching();
});