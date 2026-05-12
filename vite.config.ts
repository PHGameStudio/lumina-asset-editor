import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = __dirname;
const lightpathRoot = path.resolve(__dirname, '../Lightpath');
const assetRoots = [
  path.resolve(lightpathRoot, 'assets'),
  path.resolve(lightpathRoot, 'assets_orth'),
];
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

const isWithinAnyRoot = (filePath: string) => {
  return assetRoots.some((root) => {
    const relative = path.relative(root, filePath);
    return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
  });
};

const collectImages = () => {
  const images: Array<{ name: string; path: string; relativePath: string; group: string }> = [];

  const walk = (root: string, current: string, group: string) => {
    if (!fs.existsSync(current)) {
      return;
    }
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) {
        continue;
      }
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(root, fullPath, group);
        continue;
      }
      if (!entry.isFile()) {
        continue;
      }
      if (!IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        continue;
      }
      images.push({
        name: entry.name,
        path: fullPath,
        relativePath: path.relative(root, fullPath),
        group,
      });
    }
  };

  for (const root of assetRoots) {
    walk(root, root, path.basename(root));
  }

  images.sort((a, b) => `${a.group}/${a.relativePath}`.localeCompare(`${b.group}/${b.relativePath}`));
  return images;
};

const sendJson = (res: any, statusCode: number, payload: unknown) => {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
};

const assetPlugin = (): Plugin => ({
  name: 'lumina-asset-image-api',
  configureServer(server) {
    server.middlewares.use('/__asset/images', (_req, res) => {
      try {
        sendJson(res, 200, { ok: true, images: collectImages() });
      } catch (error: any) {
        sendJson(res, 500, { ok: false, error: error?.message || 'Failed to list asset images' });
      }
    });

    server.middlewares.use('/__asset/image', (req, res) => {
      try {
        const url = new URL(req.url || '', 'http://localhost');
        const targetPath = url.searchParams.get('path') || '';
        if (!targetPath) {
          res.statusCode = 400;
          res.end('Missing path');
          return;
        }

        const resolved = path.resolve(targetPath);
        if (!isWithinAnyRoot(resolved)) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(resolved)) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }

        const extension = path.extname(resolved).toLowerCase();
        const mimeType = extension === '.jpg' || extension === '.jpeg'
          ? 'image/jpeg'
          : extension === '.webp'
            ? 'image/webp'
            : 'image/png';
        res.setHeader('Content-Type', mimeType);
        fs.createReadStream(resolved).pipe(res);
      } catch (error: any) {
        res.statusCode = 500;
        res.end(error?.message || 'Failed to stream image');
      }
    });
  },
});

export default defineConfig({
  plugins: [react(), assetPlugin()],
  server: {
    fs: {
      allow: [projectRoot, lightpathRoot],
    },
  },
});
