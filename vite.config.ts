import path from 'path';
import fs from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');

    // Allow running the editor against a sibling Lightpath repo by default.
    // Override with LEVELS_DIR or LIGHTPATH_ROOT when needed.
    const levelsDir = env.LEVELS_DIR?.trim()
      ? path.resolve(env.LEVELS_DIR)
      : env.LIGHTPATH_ROOT?.trim()
        ? path.resolve(env.LIGHTPATH_ROOT, 'levels')
        : path.resolve(__dirname, '../Lightpath/levels');

    const resolveLevelPath = (input: string): string | null => {
      if (!input) return null;

      // Support Godot-style paths.
      if (input.startsWith('res://levels/')) {
        const rel = input.slice('res://levels/'.length);
        return path.resolve(levelsDir, rel);
      }

      // Treat bare filenames like "1.1.kdl" as levelsDir-relative.
      if (!path.isAbsolute(input) && !input.includes('/') && !input.includes('\\')) {
        return path.resolve(levelsDir, input);
      }

      // Absolute paths or relative paths with folders.
      return path.isAbsolute(input) ? input : path.resolve(process.cwd(), input);
    };

    const isWithinDir = (filePath: string, dirPath: string) => {
      const rel = path.relative(dirPath, filePath);
      return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
    };

    const sanitizeLevelName = (name: string) => {
      const base = (name || 'new_level')
        .trim()
        .replace(/\.kdl$/i, '')
        .replace(/[\\/]/g, '_')
        .replace(/\.\./g, '_')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^\.+/, '')
        .replace(/^_+|_+$/g, '');
      return `${base || 'new_level'}.kdl`;
    };

    const readJsonBody = async (req: any) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      return raw ? JSON.parse(raw) : {};
    };

    const sendJson = (res: any, statusCode: number, payload: Record<string, unknown>) => {
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(payload));
    };

    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        react(),
        {
          name: 'lumina-local-kdl-loader',
          configureServer(server) {
            server.middlewares.use('/__level/save', (req, res) => {
              (async () => {
                if (req.method !== 'POST') {
                  sendJson(res, 405, { ok: false, error: 'Method not allowed' });
                  return;
                }

                let body: any;
                try {
                  body = await readJsonBody(req);
                } catch {
                  sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
                  return;
                }

                const content = typeof body?.content === 'string' ? body.content : '';
                const targetPath = typeof body?.targetPath === 'string' ? body.targetPath.trim() : '';
                const metadataName = typeof body?.metadataName === 'string' ? body.metadataName : 'new_level';

                if (!content) {
                  sendJson(res, 400, { ok: false, error: 'Missing content' });
                  return;
                }

                const resolved = targetPath
                  ? resolveLevelPath(targetPath)
                  : path.resolve(levelsDir, sanitizeLevelName(metadataName));

                if (!resolved) {
                  sendJson(res, 400, { ok: false, error: 'Missing or invalid path' });
                  return;
                }

                if (!isWithinDir(resolved, levelsDir)) {
                  sendJson(res, 403, { ok: false, error: `Forbidden: outside levels dir (${levelsDir})` });
                  return;
                }

                if (!resolved.toLowerCase().endsWith('.kdl')) {
                  sendJson(res, 400, { ok: false, error: 'Only .kdl files are supported' });
                  return;
                }

                const mode = targetPath ? 'overwrite' : 'create';
                const overwrite = typeof body?.overwrite === 'boolean' ? body.overwrite : mode === 'overwrite';

                if (fs.existsSync(resolved) && !overwrite) {
                  sendJson(res, 409, { ok: false, error: `File already exists: ${path.basename(resolved)}` });
                  return;
                }

                fs.writeFileSync(resolved, content, 'utf8');
                sendJson(res, 200, { ok: true, mode, path: resolved });
              })().catch((e: any) => {
                sendJson(res, 500, { ok: false, error: e?.message || 'Error' });
              });
            });

            server.middlewares.use('/__level', (req, res) => {
              try {
                if (req.method !== 'GET') {
                  res.statusCode = 405;
                  res.end('Method not allowed');
                  return;
                }

                const url = new URL(req.url || '', 'http://localhost');
                const raw = url.searchParams.get('path') || '';
                const resolved = resolveLevelPath(raw);
                if (!resolved) {
                  res.statusCode = 400;
                  res.end('Missing path');
                  return;
                }

                // Safety: only allow loading files inside levelsDir.
                if (!isWithinDir(resolved, levelsDir)) {
                  res.statusCode = 403;
                  res.end(`Forbidden: outside levels dir (${levelsDir})`);
                  return;
                }

                if (!resolved.toLowerCase().endsWith('.kdl')) {
                  res.statusCode = 400;
                  res.end('Only .kdl files are supported');
                  return;
                }

                if (!fs.existsSync(resolved)) {
                  res.statusCode = 404;
                  res.end(`Not found: ${resolved}`);
                  return;
                }

                const content = fs.readFileSync(resolved, 'utf8');
                res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                res.end(content);
              } catch (e: any) {
                res.statusCode = 500;
                res.end(e?.message || 'Error');
              }
            });
          },
        },
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
