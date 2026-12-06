import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import overviewDocRaw from '../../docs/01-project-overview.md?raw';
import userGuideDocRaw from '../../docs/02-user-guide.md?raw';
import techArchDocRaw from '../../docs/03-tech-architecture.md?raw';
import skillsDocRaw from '../../docs/04-engineering-skills.md?raw';
import type { Locale } from '../i18n/translations';

export interface ProjectDocEntry {
  readonly id: string;
  readonly code: string;
  readonly filename: string;
  readonly tabLabelVi: string;
  readonly tabLabelEn: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly markdown: string;
}

export const PROJECT_DOCS_CATALOG: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    code: '01',
    filename: 'docs/01-project-overview.md',
    tabLabelVi: '01 Tổng Quan',
    tabLabelEn: '01 Overview',
    titleVi: 'Tổng Quan Dự Án & Bài Toán Bán Dẫn',
    titleEn: 'Project Overview & Semiconductor ROI',
    markdown: overviewDocRaw,
  },
  {
    id: 'user-guide',
    code: '02',
    filename: 'docs/02-user-guide.md',
    tabLabelVi: '02 Hướng Dẫn',
    tabLabelEn: '02 User Guide',
    titleVi: 'Hướng Dẫn Buồng Sạch 3D & Quy Trình EDA',
    titleEn: 'Cleanroom 3D Cockpit & EDA Workflows',
    markdown: userGuideDocRaw,
  },
  {
    id: 'tech-architecture',
    code: '03',
    filename: 'docs/03-tech-architecture.md',
    tabLabelVi: '03 Công Nghệ',
    tabLabelEn: '03 Architecture',
    titleVi: 'Công Nghệ Bên Trong, GLSL & 60 FPS Anti-Lag',
    titleEn: 'Tech Stack, Solvers, GLSL & Anti-Lag Runtime',
    markdown: techArchDocRaw,
  },
  {
    id: 'engineering-skills',
    code: '04',
    filename: 'docs/04-engineering-skills.md',
    tabLabelVi: '04 Kỹ Năng',
    tabLabelEn: '04 Skills',
    titleVi: 'Ma Trận Kỹ Năng Kỹ Thuật Solution Architect',
    titleEn: 'Principal & Solution Architect Skills Matrix',
    markdown: skillsDocRaw,
  },
] as const;

export type MarkdownBlock =
  | { readonly type: 'heading'; readonly level: 1 | 2 | 3 | 4; readonly text: string; readonly id: string }
  | { readonly type: 'code'; readonly lang: string; readonly content: string }
  | { readonly type: 'table'; readonly headers: readonly string[]; readonly rows: readonly (readonly string[])[] }
  | { readonly type: 'ul'; readonly items: readonly string[] }
  | { readonly type: 'ol'; readonly items: readonly string[] }
  | { readonly type: 'blockquote'; readonly lines: readonly string[] }
  | { readonly type: 'hr' }
  | { readonly type: 'paragraph'; readonly text: string };

function slugifyHeading(text: string, idx: number): string {
  const cleaned = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `doc-sec-${idx}-${cleaned || 'section'}`;
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  return /^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(trimmed);
}

export function parseMarkdownBlocks(raw: string): MarkdownBlock[] {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  let headingSeq = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      headingSeq += 1;
      blocks.push({ type: 'heading', level, text, id: slugifyHeading(text, headingSeq) });
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableCells(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && !lines[i].trim().startsWith('#')) {
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (/^[-*+]\s+/.test(cur)) {
          items.push(cur.replace(/^[-*+]\s+/, ''));
          i += 1;
        } else if (cur && lines[i].startsWith('  ') && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${cur}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (/^\d+\.\s+/.test(cur)) {
          items.push(cur.replace(/^\d+\.\s+/, ''));
          i += 1;
        } else if (cur && (lines[i].startsWith('   ') || lines[i].startsWith('  ')) && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${cur}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (accumulate contiguous plain lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('#') ||
        next.startsWith('```') ||
        next.startsWith('>') ||
        /^[-*+]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        (next.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

function renderInlineTokens(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(text);
  let seq = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    seq += 1;
    if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2);
      nodes.push(
        <strong key={`${keyPrefix}-b-${seq}`} className="docs-strong">
          {renderInlineTokens(inner, `${keyPrefix}-bi-${seq}`)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={`${keyPrefix}-c-${seq}`} className="docs-inline-code mono">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${seq}`} className="docs-em">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
    match = tokenRegex.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function dispatchBgWebglPause(paused: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused } }));
}

export interface ProjectDocsDrawerProps {
  readonly locale?: Locale;
  readonly defaultOpen?: boolean;
}

export const ProjectDocsDrawer: React.FC<ProjectDocsDrawerProps> = ({
  locale = 'en',
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = PROJECT_DOCS_CATALOG[activeIndex] ?? PROJECT_DOCS_CATALOG[0];

  const blocks = useMemo(() => parseMarkdownBlocks(activeDoc.markdown), [activeDoc.markdown]);

  const sectionAnchors = useMemo(
    () =>
      blocks.filter(
        (b): b is Extract<MarkdownBlock, { type: 'heading' }> =>
          b.type === 'heading' && b.level === 2
      ),
    [blocks]
  );

  // Pause background WebGL stage (0% GPU while reading docs) and restore cleanly on close/unmount
  useEffect(() => {
    dispatchBgWebglPause(isOpen);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      dispatchBgWebglPause(false);
    };
  }, []);

  // Escape key closes drawer
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Reset scroll top and copy status on tab change
  useEffect(() => {
    setCopyStatus('idle');
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activeIndex, isOpen]);

  const handleCopyMarkdown = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeDoc.markdown);
        setCopyStatus('copied');
      } else {
        setCopyStatus('failed');
      }
    } catch {
      setCopyStatus('failed');
    }
    window.setTimeout(() => setCopyStatus('idle'), 2000);
  };

  const handleJumpSection = (anchorId: string) => {
    const host = bodyRef.current;
    if (!host) return;
    const target = host.querySelector<HTMLElement>(`#${anchorId}`);
    if (target) {
      target.scrollIntoView({ block: 'start' });
    }
  };

  const isVi = locale === 'vi';
  const launcherLabel = isVi ? 'Tài Liệu Dự Án' : 'Docs & Tech';
  const copyLabel =
    copyStatus === 'copied'
      ? isVi
        ? 'Đã Sao Chép'
        : 'Copied MD'
      : copyStatus === 'failed'
        ? isVi
          ? 'Lỗi Clipboard'
          : 'Blocked'
        : isVi
          ? 'Sao Chép MD'
          : 'Copy Markdown';

  const modalNode = isOpen ? (
    <div
      className="docs-drawer-backdrop"
      role="presentation"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="docs-drawer-shell"
        role="dialog"
        aria-modal="true"
        aria-label={isVi ? 'Tài Liệu Kỹ Thuật Dự Án' : 'Project Engineering Documentation'}
        data-testid="project-docs-drawer"
        onClick={(ev) => ev.stopPropagation()}
      >
        {/* Header Strip */}
        <div className="docs-drawer-header">
          <div className="docs-header-meta">
            <span className="docs-kicker mono">SYNTH-CHIP-SILICON // ENGINEERING DOSSIER</span>
            <h2 className="docs-header-title">
              {isVi ? activeDoc.titleVi : activeDoc.titleEn}
            </h2>
          </div>

          <div className="docs-header-actions">
            <span className="docs-file-pill mono">{activeDoc.filename}</span>
            <button
              type="button"
              className={`docs-action-btn mono ${copyStatus === 'copied' ? 'is-copied' : ''}`}
              onClick={handleCopyMarkdown}
            >
              {copyLabel}
            </button>
            <button
              type="button"
              className="docs-close-btn mono"
              aria-label={isVi ? 'Đóng Tài Liệu' : 'Close Documentation'}
              onClick={() => setIsOpen(false)}
            >
              ESC / {isVi ? 'ĐÓNG' : 'CLOSE'}
            </button>
          </div>
        </div>

        {/* 4 Standalone Markdown Document Tabs */}
        <div
          className="docs-tabs-bar"
          role="tablist"
          aria-label={isVi ? 'Danh mục tài liệu dự án' : 'Project Documentation Tabs'}
        >
          {PROJECT_DOCS_CATALOG.map((doc, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`project-docs-tab-${idx}`}
                className={`docs-tab-btn mono ${active ? 'active' : ''}`}
                onClick={() => setActiveIndex(idx)}
              >
                <span>{isVi ? doc.tabLabelVi : doc.tabLabelEn}</span>
                <span className="docs-tab-file">{doc.code}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Section Jump Outline */}
        {sectionAnchors.length > 0 && (
          <nav
            className="docs-jump-bar"
            aria-label={isVi ? 'Mục lục nhanh' : 'Quick Section Jump'}
          >
            <span className="docs-jump-label mono">{isVi ? 'MỤC LỤC:' : 'SECTIONS:'}</span>
            <div className="docs-jump-pills">
              {sectionAnchors.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  className="docs-jump-btn mono"
                  onClick={() => handleJumpSection(sec.id)}
                >
                  {sec.text}
                </button>
              ))}
            </div>
          </nav>
        )}

        {/* Pure React JSX Markdown Body */}
        <article ref={bodyRef} className="docs-drawer-body scroll-contain">
          {blocks.map((block, bIdx) => {
            const key = `${activeDoc.id}-blk-${bIdx}`;

            if (block.type === 'heading') {
              if (block.level === 1) {
                return (
                  <h1 key={key} id={block.id} className="docs-h1">
                    {renderInlineTokens(block.text, key)}
                  </h1>
                );
              }
              if (block.level === 2) {
                return (
                  <h2 key={key} id={block.id} className="docs-h2">
                    {renderInlineTokens(block.text, key)}
                  </h2>
                );
              }
              if (block.level === 3) {
                return (
                  <h3 key={key} id={block.id} className="docs-h3">
                    {renderInlineTokens(block.text, key)}
                  </h3>
                );
              }
              return (
                <h4 key={key} id={block.id} className="docs-h4">
                  {renderInlineTokens(block.text, key)}
                </h4>
              );
            }

            if (block.type === 'hr') {
              return <hr key={key} className="docs-hr" />;
            }

            if (block.type === 'blockquote') {
              return (
                <blockquote key={key} className="docs-quote">
                  {block.lines.map((qLine, qIdx) => (
                    <p key={`${key}-q-${qIdx}`}>
                      {renderInlineTokens(qLine, `${key}-q-${qIdx}`)}
                    </p>
                  ))}
                </blockquote>
              );
            }

            if (block.type === 'code') {
              return (
                <div key={key} className="docs-code-wrap">
                  {block.lang && <span className="docs-code-lang mono">{block.lang}</span>}
                  <pre className="docs-code-block mono">
                    <code>{block.content}</code>
                  </pre>
                </div>
              );
            }

            if (block.type === 'table') {
              return (
                <div key={key} className="docs-table-wrap">
                  <table className="docs-table">
                    <thead>
                      <tr>
                        {block.headers.map((h, hIdx) => (
                          <th key={`${key}-th-${hIdx}`}>
                            {renderInlineTokens(h, `${key}-th-${hIdx}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row, rIdx) => (
                        <tr key={`${key}-tr-${rIdx}`}>
                          {row.map((cell, cIdx) => (
                            <td key={`${key}-td-${rIdx}-${cIdx}`}>
                              {renderInlineTokens(cell, `${key}-td-${rIdx}-${cIdx}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }

            if (block.type === 'ul') {
              return (
                <ul key={key} className="docs-ul">
                  {block.items.map((item, iIdx) => (
                    <li key={`${key}-li-${iIdx}`}>
                      {renderInlineTokens(item, `${key}-li-${iIdx}`)}
                    </li>
                  ))}
                </ul>
              );
            }

            if (block.type === 'ol') {
              return (
                <ol key={key} className="docs-ol">
                  {block.items.map((item, iIdx) => (
                    <li key={`${key}-oli-${iIdx}`}>
                      {renderInlineTokens(item, `${key}-oli-${iIdx}`)}
                    </li>
                  ))}
                </ol>
              );
            }

            return (
              <p key={key} className="docs-p">
                {renderInlineTokens(block.text, key)}
              </p>
            );
          })}
        </article>

        {/* Footer Status Strip */}
        <div className="docs-drawer-footer mono">
          <span>
            {isVi
              ? 'WEBGL NỀN ĐÃ TẠM DỪNG (0% GPU) TRONG KHI ĐỌC TÀI LIỆU'
              : 'BACKGROUND WEBGL PAUSED (0% GPU) WHILE READING DOSSIER'}
          </span>
          <span>
            {activeIndex + 1} / {PROJECT_DOCS_CATALOG.length} // PURE JSX MARKDOWN
          </span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        data-testid="project-docs-launcher"
        className={`docs-launcher-btn mono ${isOpen ? 'active' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      >
        <span className="docs-launcher-dot" aria-hidden="true" />
        <span>{launcherLabel}</span>
      </button>
      {modalNode && typeof document !== 'undefined'
        ? createPortal(modalNode, document.body)
        : modalNode}
    </>
  );
};

export default ProjectDocsDrawer;
