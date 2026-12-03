import * as vscode from 'vscode';

export type HighlightStyle = 'underline' | 'box' | 'background';

export interface TagifyConfig {
  enabled: boolean;
  languages: string[];
  maxFileSize: number;
  highlightEnabled: boolean;
  highlightStyle: HighlightStyle;
  highlightColor: string;
  showStatusBar: boolean;
}

export const DEFAULT_LANGUAGES = [
  'html', 'xml', 'xsl', 'xhtml', 'svg', 'php', 'blade', 'laravel-blade', 'vue', 'vue-html',
  'svelte', 'astro', 'javascript', 'javascriptreact', 'typescript', 'typescriptreact',
  'handlebars', 'razor', 'aspnetcorerazor', 'erb', 'html.erb', 'ejs', 'twig', 'jinja',
  'django-html', 'liquid', 'nunjucks', 'mdx', 'jsp', 'volt'
];

export function getConfig(): TagifyConfig {
  const c = vscode.workspace.getConfiguration('tagifyPro');
  return {
    enabled: c.get<boolean>('enabled', true),
    languages: c.get<string[]>('languages', DEFAULT_LANGUAGES),
    maxFileSize: c.get<number>('maxFileSize', 1000000),
    highlightEnabled: c.get<boolean>('highlight.enabled', true),
    highlightStyle: c.get<HighlightStyle>('highlight.style', 'underline'),
    highlightColor: c.get<string>('highlight.color', ''),
    showStatusBar: c.get<boolean>('statusBar.enabled', true)
  };
}

const IGNORED_SCHEMES = new Set([
  'output', 'git', 'gitlens', 'vscode-scm', 'debug', 'comment', 'vscode-terminal',
  'vscode-notebook-cell', 'vscode-chat-code-block'
]);

export function isSupportedDocument(doc: vscode.TextDocument, cfg: TagifyConfig): boolean {
  if (IGNORED_SCHEMES.has(doc.uri.scheme)) return false;
  return cfg.languages.includes(doc.languageId);
}
