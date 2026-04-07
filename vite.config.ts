import path from 'path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { parseKDL, generateKDL } from './services/kdlService';
import { autoGenerateFloorsFromPlayer } from './services/autoFloorService';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const lightpathRoot = env.LIGHTPATH_ROOT?.trim()
      ? path.resolve(env.LIGHTPATH_ROOT)
      : path.resolve(__dirname, '../Lightpath');

    // Allow running the editor against a sibling Lightpath repo by default.
    // Override with LEVELS_DIR or LIGHTPATH_ROOT when needed.
    const levelsDir = env.LEVELS_DIR?.trim()
      ? path.resolve(env.LEVELS_DIR)
      : path.resolve(lightpathRoot, 'levels');

    const narrativePackagesDir = env.NARRATIVE_PACKAGES_DIR?.trim()
      ? path.resolve(env.NARRATIVE_PACKAGES_DIR)
      : path.resolve(lightpathRoot, 'narrative/packages');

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

    const sanitizePackageId = (name: string) => {
      const base = (name || 'new_package')
        .trim()
        .replace(/[\\/]/g, '_')
        .replace(/\.\./g, '_')
        .replace(/[<>:"|?*\x00-\x1F]/g, '_')
        .replace(/\s+/g, ' ')
        .replace(/^ +| +$/g, '');
      return base || 'new_package';
    };

    const walkLevelFiles = (dirPath: string): string[] => {
      if (!fs.existsSync(dirPath)) return [];
      const results: string[] = [];
      for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
        const resolved = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          results.push(...walkLevelFiles(resolved));
          continue;
        }
        if (entry.isFile() && resolved.toLowerCase().endsWith('.kdl')) {
          results.push(resolved);
        }
      }
      return results;
    };

    const resolveNarrativePackageDir = (input: string): string | null => {
      const normalized = sanitizePackageId(input);
      if (!normalized) return null;
      return path.resolve(narrativePackagesDir, normalized);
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

    const registerLocalApi = (middlewares: { use: (route: string, handler: (req: any, res: any) => void) => void }) => {
      middlewares.use('/__narrative/list', (req, res) => {
        try {
          if (req.method !== 'GET') {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
            return;
          }

          const packageIds = fs.existsSync(narrativePackagesDir)
            ? fs.readdirSync(narrativePackagesDir, { withFileTypes: true })
                .filter((entry) => entry.isDirectory())
                .map((entry) => entry.name)
                .sort((a, b) => a.localeCompare(b))
            : [];

          sendJson(res, 200, { ok: true, packageIds });
        } catch (e: any) {
          sendJson(res, 500, { ok: false, error: e?.message || 'Error' });
        }
      });

      middlewares.use('/__narrative/save', (req, res) => {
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

          const rawPackageId = typeof body?.packageId === 'string' ? body.packageId : '';
          const content = typeof body?.content === 'string' ? body.content : '';
          const affect = typeof body?.affect === 'string' ? body.affect : '';

          if (!rawPackageId.trim()) {
            sendJson(res, 400, { ok: false, error: 'Missing packageId' });
            return;
          }

          const packageDir = resolveNarrativePackageDir(rawPackageId);
          if (!packageDir) {
            sendJson(res, 400, { ok: false, error: 'Invalid packageId' });
            return;
          }

          if (packageDir === narrativePackagesDir || !isWithinDir(packageDir, narrativePackagesDir)) {
            sendJson(res, 403, { ok: false, error: `Forbidden: outside narrative packages dir (${narrativePackagesDir})` });
            return;
          }

          fs.mkdirSync(packageDir, { recursive: true });
          fs.writeFileSync(path.join(packageDir, 'content.md'), content, 'utf8');

          const affectPath = path.join(packageDir, 'affect.json');
          if (affect.trim()) {
            fs.writeFileSync(affectPath, affect, 'utf8');
          } else if (fs.existsSync(affectPath)) {
            fs.unlinkSync(affectPath);
          }

          sendJson(res, 200, {
            ok: true,
            packageId: path.basename(packageDir),
            hasAffect: Boolean(affect.trim()),
          });
        })().catch((e: any) => {
          sendJson(res, 500, { ok: false, error: e?.message || 'Error' });
        });
      });

      middlewares.use('/__narrative/delete', (req, res) => {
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

          const rawPackageId = typeof body?.packageId === 'string' ? body.packageId : '';
          if (!rawPackageId.trim()) {
            sendJson(res, 400, { ok: false, error: 'Missing packageId' });
            return;
          }

          const packageDir = resolveNarrativePackageDir(rawPackageId);
          if (!packageDir) {
            sendJson(res, 400, { ok: false, error: 'Invalid packageId' });
            return;
          }

          if (packageDir === narrativePackagesDir || !isWithinDir(packageDir, narrativePackagesDir)) {
            sendJson(res, 403, { ok: false, error: `Forbidden: outside narrative packages dir (${narrativePackagesDir})` });
            return;
          }

          if (!fs.existsSync(packageDir)) {
            sendJson(res, 404, { ok: false, error: `Package not found: ${rawPackageId}` });
            return;
          }

          fs.rmSync(packageDir, { recursive: true, force: true });
          sendJson(res, 200, { ok: true, packageId: path.basename(packageDir) });
        })().catch((e: any) => {
          sendJson(res, 500, { ok: false, error: e?.message || 'Error' });
        });
      });

      middlewares.use('/__narrative', (req, res) => {
        try {
          if (req.method !== 'GET') {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
            return;
          }

          const url = new URL(req.url || '', 'http://localhost');
          const rawPackageId = url.searchParams.get('package') || '';
          const packageDir = resolveNarrativePackageDir(rawPackageId);

          if (!packageDir) {
            sendJson(res, 400, { ok: false, error: 'Missing package' });
            return;
          }

          if (packageDir === narrativePackagesDir || !isWithinDir(packageDir, narrativePackagesDir)) {
            sendJson(res, 403, { ok: false, error: `Forbidden: outside narrative packages dir (${narrativePackagesDir})` });
            return;
          }

          if (!fs.existsSync(packageDir)) {
            sendJson(res, 404, { ok: false, error: `Package not found: ${rawPackageId}` });
            return;
          }

          const contentPath = path.join(packageDir, 'content.md');
          const affectPath = path.join(packageDir, 'affect.json');

          sendJson(res, 200, {
            ok: true,
            packageId: path.basename(packageDir),
            content: fs.existsSync(contentPath) ? fs.readFileSync(contentPath, 'utf8') : '',
            affect: fs.existsSync(affectPath) ? fs.readFileSync(affectPath, 'utf8') : '',
            hasAffect: fs.existsSync(affectPath),
          });
        } catch (e: any) {
          sendJson(res, 500, { ok: false, error: e?.message || 'Error' });
        }
      });

      middlewares.use('/__level/save', (req, res) => {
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

      middlewares.use('/__level/auto-floor-all', (req, res) => {
        (async () => {
          if (req.method !== 'POST') {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
            return;
          }

          const files = walkLevelFiles(levelsDir)
            .filter((filePath) => path.basename(filePath).toLowerCase() !== 'hub_snapshot.kdl')
            .sort((a, b) => a.localeCompare(b));

          let updated = 0;
          let skipped = 0;
          const errors: Array<{ path: string; error: string }> = [];

          for (const filePath of files) {
            try {
              const content = fs.readFileSync(filePath, 'utf8');
              const level = parseKDL(content);
              const result = autoGenerateFloorsFromPlayer(level);

              if ('error' in result) {
                skipped += 1;
                continue;
              }

              fs.writeFileSync(filePath, generateKDL(result.level), 'utf8');
              updated += 1;
            } catch (e: any) {
              errors.push({
                path: filePath,
                error: e?.message || 'Unknown error',
              });
            }
          }

          sendJson(res, 200, {
            ok: true,
            updated,
            skipped,
            errors,
          });
        })().catch((e: any) => {
          sendJson(res, 500, { ok: false, error: e?.message || 'Error' });
        });
      });

      middlewares.use('/__level', (req, res) => {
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
            registerLocalApi(server.middlewares);
          },
          configurePreviewServer(server) {
            registerLocalApi(server.middlewares);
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
