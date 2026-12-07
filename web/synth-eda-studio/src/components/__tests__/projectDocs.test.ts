import { describe, expect, it } from 'vitest';
import drawerSourceRaw from '../ProjectDocsDrawer.tsx?raw';
import rootDoc01Raw from '../../../../../docs/01-project-overview.md?raw';
import rootDoc02Raw from '../../../../../docs/02-user-guide.md?raw';
import rootDoc03Raw from '../../../../../docs/03-tech-architecture.md?raw';
import rootDoc04Raw from '../../../../../docs/04-engineering-skills.md?raw';
import {
  PROJECT_DOCS_CATALOG,
  parseMarkdownBlocks,
} from '../ProjectDocsDrawer';

const FORBIDDEN_EMOJI_OR_DINGBAT_RX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const FORBIDDEN_HTML_INJECTION_RX =
  /<\s*(script|iframe|object|embed|svg|img|style|link)\b|on[a-z]+\s*=|javascript:/i;

describe('Wave 18 Standalone Project Documentation Dossier & Pure-JSX Reader', () => {
  it('loads all 4 standalone markdown docs non-empty with valid metadata', () => {
    expect(PROJECT_DOCS_CATALOG).toHaveLength(4);
    expect(PROJECT_DOCS_CATALOG.map((d) => d.filename)).toEqual([
      'docs/01-project-overview.md',
      'docs/02-user-guide.md',
      'docs/03-tech-architecture.md',
      'docs/04-engineering-skills.md',
    ]);

    for (const doc of PROJECT_DOCS_CATALOG) {
      expect(doc.markdown.trim().length).toBeGreaterThan(2500);
      expect(doc.tabLabelVi.length).toBeGreaterThan(4);
      expect(doc.tabLabelEn.length).toBeGreaterThan(4);
    }
  });

  it('mirrors all 4 standalone docs byte-for-byte between web/synth-eda-studio/docs and repo root docs/', () => {
    const rootMirrors = [rootDoc01Raw, rootDoc02Raw, rootDoc03Raw, rootDoc04Raw];
    PROJECT_DOCS_CATALOG.forEach((doc, idx) => {
      expect(doc.markdown).toBe(rootMirrors[idx]);
    });
  });

  it('grounds all 4 docs in verified synth-chip-silicon domain specifics and bilingual sections', () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS_CATALOG.map((d) => d.markdown);

    // 01 Project Overview
    expect(overview).toContain('SYNTH-CHIP-SILICON');
    expect(overview).toContain('CoWoS-L');
    expect(overview).toContain('HBM4');
    expect(overview).toContain('BSPDN');
    expect(overview).toContain('FastAPI');

    // 02 User Guide (required Wave 21A non-human fab robotics & workflows)
    expect(guide).toContain('6-DOF EFEM Wafer Robot');
    expect(guide).toContain('Dual-Axis Micro-Probe Metrology Gantry');
    expect(guide).toContain('13.5nm EUV Exposure');
    expect(guide).toContain('Metrology QC');
    expect(guide).toContain('Yield Bin');
    expect(guide).toContain('CoWoS-L Thermal FEA');
    expect(guide).toContain('Elmore STA');
    expect(guide).not.toMatch(/bunny suit|CleanroomProcessEngineer|ISO-1 Cleanroom Engineer/i);

    // 03 Tech Architecture (stack, solvers, anti-lag & CSP)
    expect(arch).toContain('Gauss-Seidel');
    expect(arch).toContain('SwiftShader');
    expect(arch).toContain('fenceSync');
    expect(arch).toContain('PointLight');
    expect(arch).toContain('Content-Security-Policy');
    expect(arch).toContain('tvt:pause-bg-webgl');

    // 04 Engineering Skills Matrix
    expect(skills).toContain('Solution Architect');
    expect(skills).toContain('golden_vectors.json');
    expect(skills).toContain('GLSL');
    expect(skills).toContain('OWASP');
  });

  it('enforces zero Unicode emojis, zero dingbats, and zero raw HTML injection tags across all 4 docs', () => {
    for (const doc of PROJECT_DOCS_CATALOG) {
      expect(
        FORBIDDEN_EMOJI_OR_DINGBAT_RX.test(doc.markdown),
        `Forbidden emoji/dingbat found in ${doc.filename}`
      ).toBe(false);
      expect(
        FORBIDDEN_HTML_INJECTION_RX.test(doc.markdown),
        `Forbidden raw HTML injection pattern found in ${doc.filename}`
      ).toBe(false);
    }
  });

  it('parses headings, tables, lists, and fenced code blocks cleanly via pure-JSX parser', () => {
    for (const doc of PROJECT_DOCS_CATALOG) {
      const blocks = parseMarkdownBlocks(doc.markdown);
      expect(blocks.length).toBeGreaterThan(10);
      expect(blocks.some((b) => b.type === 'heading' && b.level === 1)).toBe(true);
      expect(blocks.some((b) => b.type === 'heading' && b.level === 2)).toBe(true);
      expect(blocks.some((b) => b.type === 'table')).toBe(true);
    }

    const archBlocks = parseMarkdownBlocks(PROJECT_DOCS_CATALOG[2].markdown);
    expect(archBlocks.some((b) => b.type === 'code')).toBe(true);
  });

  it('enforces ProjectDocsDrawer data-testids, WebGL pause event, zero emojis, and zero XSS sinks', () => {
    expect(drawerSourceRaw).toContain('data-testid="project-docs-launcher"');
    expect(drawerSourceRaw).toContain('data-testid="project-docs-drawer"');
    expect(drawerSourceRaw).toContain('data-testid={`project-docs-tab-${idx}`}');
    expect(drawerSourceRaw).toContain("new CustomEvent('tvt:pause-bg-webgl'");
    expect(FORBIDDEN_EMOJI_OR_DINGBAT_RX.test(drawerSourceRaw)).toBe(false);
    expect(drawerSourceRaw).not.toMatch(/dangerouslySetInnerHTML/);
    expect(drawerSourceRaw).not.toMatch(/\.innerHTML\b/);
    expect(drawerSourceRaw).not.toMatch(/\beval\s*\(/);
  });
});
