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
            server.middlewares.use('/__level', (req, res) => {
              try {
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
