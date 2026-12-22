import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Public Clarity project ID. Leave empty to disable the integration.
const project = '';
if (project) {
  if (!/^[a-z0-9]+$/i.test(project)) throw Error('Invalid Clarity project');
  const tag = '<script defer src="/port-analytics.js" data-project="' + project + '"></script>';
  for (const path of readdirSync('dist', {recursive:true})) {
    if (!/^(?:(?:landowners|how-it-works|property-research|about|buy-land|sell-land|privacy|terms|insights(?:\/[a-z0-9-]+)?)\/)?index\.html$/.test(path)) continue;
    const file = 'dist/' + path;
    const html = readFileSync(file,'utf8');
    if (!html.includes('/port-analytics.js')) writeFileSync(file,html.replace(/<\/head>/i,tag + '</head>'));
  }
}
