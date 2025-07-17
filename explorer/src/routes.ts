import { Express, Request, Response } from 'express';
import { ExplorerService } from './services/explorer.service';

export function setupRoutes(app: Express, explorerService: ExplorerService): void {
  app.get('/', async (req: Request, res: Response) => {
    const [powBlocks, posBlocks, stats] = await Promise.all([
      explorerService.getLatestBlocks('pow', 5),
      explorerService.getLatestBlocks('pos', 5),
      explorerService.getNetworkStats(),
    ]);
    
    res.render('index', {
      powBlocks,
      posBlocks,
      stats,
    });
  });

  app.get('/pow', async (req: Request, res: Response) => {
    const blocks = await explorerService.getLatestBlocks('pow', 20);
    const stats = await explorerService.getNetworkStats();
    
    res.render('chain', {
      chain: 'pow',
      chainName: 'Proof of Work',
      blocks,
      stats: stats?.pow,
    });
  });

  app.get('/pos', async (req: Request, res: Response) => {
    const blocks = await explorerService.getLatestBlocks('pos', 20);
    const stats = await explorerService.getNetworkStats();
    
    res.render('chain', {
      chain: 'pos',
      chainName: 'Proof of Stake',
      blocks,
      stats: stats?.pos,
    });
  });

  app.get('/block/:chain/:id', async (req: Request, res: Response) => {
    const { chain, id } = req.params;
    const block = await explorerService.getBlock(chain as 'pow' | 'pos', id);
    
    if (!block) {
      return res.status(404).render('404', { message: 'Block not found' });
    }
    
    res.render('block', {
      chain,
      block,
    });
  });

  app.get('/tx/:id', async (req: Request, res: Response) => {
    const transaction = await explorerService.getTransaction(req.params.id);
    
    if (!transaction) {
      return res.status(404).render('404', { message: 'Transaction not found' });
    }
    
    res.render('transaction', {
      transaction,
    });
  });

  app.get('/address/:address', async (req: Request, res: Response) => {
    const addressInfo = await explorerService.getAddress(req.params.address);
    
    if (!addressInfo) {
      return res.status(404).render('404', { message: 'Address not found' });
    }
    
    res.render('address', {
      address: addressInfo,
    });
  });

  app.get('/search', async (req: Request, res: Response) => {
    const { q } = req.query;
    
    if (!q || typeof q !== 'string') {
      return res.redirect('/');
    }
    
    const result = await explorerService.searchBlockOrTransaction(q.trim());
    
    if (!result) {
      return res.status(404).render('404', { message: 'Nothing found for your search' });
    }
    
    switch (result.type) {
      case 'block':
        return res.redirect(`/block/${result.chain}/${result.data.height}`);
      case 'transaction':
        return res.redirect(`/tx/${result.data.id}`);
      case 'address':
        return res.redirect(`/address/${result.data.address}`);
      default:
        return res.redirect('/');
    }
  });

  app.get('/api/stats', async (req: Request, res: Response) => {
    const stats = await explorerService.getNetworkStats();
    res.json(stats);
  });

  app.get('/api/blocks/:chain', async (req: Request, res: Response) => {
    const { chain } = req.params;
    const { limit = '10' } = req.query;
    
    const blocks = await explorerService.getLatestBlocks(
      chain as 'pow' | 'pos',
      parseInt(limit as string)
    );
    
    res.json(blocks);
  });
}