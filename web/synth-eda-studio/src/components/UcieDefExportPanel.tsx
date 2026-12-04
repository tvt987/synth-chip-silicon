import React, { useState } from 'react';
import {
  UCIE_TIERS,
  type SiliconSignoffReport,
  type UciePackageTierId,
} from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';

interface UcieDefExportPanelProps {
  signoff: SiliconSignoffReport;
  ucieTier: UciePackageTierId;
  onSelectUcieTier: (tier: UciePackageTierId) => void;
  ucieDataRate: number;
  onChangeUcieDataRate: (rate: number) => void;
  ucieUtilization: number;
  onChangeUcieUtilization: (util: number) => void;
  t: EdaTranslations;
}

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const UcieDefExportPanel: React.FC<UcieDefExportPanelProps> = ({
  signoff,
  ucieTier,
  onSelectUcieTier,
  ucieDataRate,
  onChangeUcieDataRate,
  ucieUtilization,
  onChangeUcieUtilization,
  t,
}) => {
  const [exportView, setExportView] = useState<'def' | 'json'>('def');
  const [copyFeedback, setCopyFeedback] = useState<string>('');

  const ucie = signoff.ucie_summary;
  const jsonPayload = JSON.stringify(signoff, null, 2);
  const activeContent = exportView === 'def' ? signoff.def_floorplan : jsonPayload;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopyFeedback(exportView === 'def' ? t.copiedDef : t.copiedJson);
      window.setTimeout(() => setCopyFeedback(''), 2000);
    } catch {
      setCopyFeedback(t.clipboardBlocked);
      window.setTimeout(() => setCopyFeedback(''), 2000);
    }
  };

  const handleDownloadDef = () => {
    downloadTextFile(
      `synth_cowos_l_${signoff.wafer_summary.topology_id}.def`,
      signoff.def_floorplan,
      'text/plain;charset=utf-8'
    );
  };

  const handleDownloadJson = () => {
    downloadTextFile(
      `synth_silicon_signoff_${signoff.wafer_summary.topology_id}.json`,
      jsonPayload,
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="workbench-grid-two">
      {/* Left: UCIe 2.0 Interconnect Physics & Routing Budget */}
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelUcieTitle}</h2>
          <span className="panel-meta">PITCH: {ucie.bump_pitch_um}um</span>
        </div>

        <div className="panel-body">
          <div className="control-group">
            <div className="control-label-row">
              <span>{t.ctrlPackageTier}</span>
              <span className="control-val">{ucie.interposer_routing_layers} RDL LAYERS</span>
            </div>
            <div className="segmented-row">
              {(['standard_2d', 'advanced_cowos_l', 'hybrid_3d_soic'] as UciePackageTierId[]).map(
                (tier) => (
                  <button
                    key={tier}
                    type="button"
                    className={`seg-btn ${ucieTier === tier ? 'active-copper' : ''}`}
                    onClick={() => onSelectUcieTier(tier)}
                  >
                    {tier === 'standard_2d'
                      ? '2D ORGANIC (100um)'
                      : tier === 'advanced_cowos_l'
                        ? 'COWOS-L (25um)'
                        : '3D SOIC-X (9um)'}
                  </button>
                )
              )}
            </div>
            <div className="mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {t.ctrlActiveProfile}: {UCIE_TIERS[ucieTier].label}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>{t.ctrlLaneRate}</span>
              <span className="control-val">{ucieDataRate.toFixed(0)} GT/s</span>
            </div>
            <div className="segmented-row">
              {[16, 24, 32].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  className={`seg-btn ${ucieDataRate === rate ? 'active' : ''}`}
                  onClick={() => onChangeUcieDataRate(rate)}
                >
                  {rate} GT/s
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>{t.ctrlTrafficUtil}</span>
              <span className="control-val">{Math.round(ucieUtilization * 100)}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={Math.round(ucieUtilization * 100)}
              onChange={(e) => onChangeUcieUtilization(Number(e.target.value) / 100)}
              className="eda-slider"
              aria-label="UCIe 2.0 Traffic Utilization Percentage"
            />
          </div>

          <div className="kpi-grid-3">
            <div className="kpi-card">
              <span className="kpi-label">{t.kpiShorelineBw}</span>
              <span className="kpi-value text-copper">
                {ucie.shoreline_bw_bidir_tbps_per_mm.toFixed(2)}
              </span>
              <span className="kpi-sub">
                Tbps/mm ({ucie.shoreline_bw_unidir_tbps_per_mm.toFixed(2)} uni)
              </span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">{t.kpiLinkEnergy}</span>
              <span className="kpi-value text-cyan">{ucie.energy_per_bit_pj.toFixed(3)}</span>
              <span className="kpi-sub">pJ/bit | {ucie.die_to_die_latency_ns.toFixed(2)} ns</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">{t.kpiBridgePower}</span>
              <span className="kpi-value text-euv">{ucie.ucie_bridge_power_w.toFixed(2)} W</span>
              <span className="kpi-sub">{ucie.power_density_w_per_mm2.toFixed(3)} W/mm2 PHY</span>
            </div>
          </div>

          <div className="table-scroll-wrap">
            <table className="eda-table">
              <thead>
                <tr>
                  <th>{t.tblInterconnectParam}</th>
                  <th className="num-right">{t.tblValue}</th>
                  <th className="num-right">{t.tblBudgetUnit}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{t.rowActiveShoreline}</td>
                  <td className="num-right">{ucie.active_shoreline_mm.toFixed(1)}</td>
                  <td className="num-right">mm ({ucie.ucie_bridge_count} bridges)</td>
                </tr>
                <tr>
                  <td>{t.rowBisectionBw}</td>
                  <td className="num-right text-cyan">{ucie.total_d2d_bw_bidir_tbps.toFixed(2)}</td>
                  <td className="num-right">Tbps bidir</td>
                </tr>
                <tr>
                  <td>{t.rowHbm4Bw}</td>
                  <td className="num-right text-emerald">{ucie.hbm4_aggregate_bw_tbps.toFixed(2)}</td>
                  <td className="num-right">Tbps (16384-bit)</td>
                </tr>
                <tr>
                  <td>{t.rowPhyArea}</td>
                  <td className="num-right">{ucie.ucie_phy_area_mm2.toFixed(1)}</td>
                  <td className="num-right">mm2 ({ucie.ucie_area_overhead_pct.toFixed(2)}%)</td>
                </tr>
                <tr>
                  <td>{t.rowRdlUtil}</td>
                  <td className="num-right">{ucie.interposer_routing_utilization_pct.toFixed(1)}%</td>
                  <td className="num-right">
                    {signoff.checks.ucie_routing_within_budget ? t.verdictPass : 'CONGESTED'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div
            className={`alarm-banner ${
              signoff.signoff_verdict === 'SIGNOFF_PASS'
                ? 'alarm-emerald'
                : signoff.signoff_verdict === 'CONDITIONAL_WARNING'
                  ? 'alarm-copper'
                  : 'alarm-crimson'
            }`}
          >
            <strong>
              {t.verdictSignoffPrefix}: {signoff.signoff_verdict}
            </strong>
            <span>{signoff.recommendation}</span>
          </div>
        </div>
      </div>

      {/* Right: DEF 5.8 Floorplan & JSON Sign-Off Exporter */}
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelDefExportTitle}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            <button
              type="button"
              className={`hud-btn ${exportView === 'def' ? 'active-cyan' : ''}`}
              onClick={() => setExportView('def')}
            >
              DEF 5.8 FLOORPLAN
            </button>
            <button
              type="button"
              className={`hud-btn ${exportView === 'json' ? 'active-cyan' : ''}`}
              onClick={() => setExportView('json')}
            >
              JSON SIGN-OFF
            </button>
          </div>
        </div>

        <div className="panel-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button type="button" className="action-btn" onClick={handleDownloadDef}>
              {t.btnExportDef}
            </button>
            <button type="button" className="action-btn" onClick={handleDownloadJson}>
              {t.btnExportJson}
            </button>
            <button type="button" className="action-btn secondary" onClick={handleCopy}>
              {copyFeedback || t.btnCopyActive}
            </button>
          </div>

          <pre className="code-block" aria-label="Generated EDA Floorplan or Sign-Off Output">
            {activeContent}
          </pre>

          <div className="kpi-grid">
            <div className="kpi-card">
              <span className="kpi-label">TJ &lt;= 105C</span>
              <span
                className={`kpi-value ${signoff.checks.tj_under_105c ? 'text-emerald' : 'text-crimson'}`}
                style={{ fontSize: '14px' }}
              >
                {signoff.checks.tj_under_105c ? t.verdictPass : 'FAIL'}
              </span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">HBM4 &lt;= 85C</span>
              <span
                className={`kpi-value ${signoff.checks.hbm4_under_85c ? 'text-emerald' : 'text-copper'}`}
                style={{ fontSize: '14px' }}
              >
                {signoff.checks.hbm4_under_85c ? t.verdictPass : t.verdictHbm2x}
              </span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">{t.checkFeaEnergy}</span>
              <span className="kpi-value text-emerald" style={{ fontSize: '14px' }}>
                {signoff.checks.energy_conserved ? t.checkConserved : t.checkDrift}
              </span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">{t.checkUcieRdl}</span>
              <span className="kpi-value text-emerald" style={{ fontSize: '14px' }}>
                {signoff.checks.ucie_routing_within_budget ? t.checkClean : t.checkOverflow}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
