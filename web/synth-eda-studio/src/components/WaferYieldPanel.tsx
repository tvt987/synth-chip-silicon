import React from 'react';
import { DisaggregationCostChart } from './DisaggregationCostChart';
import { WaferYieldSvg } from './WaferYieldSvg';
import {
  PROCESS_NODES,
  TOPOLOGIES,
  type ProcessNodeId,
  type TopologyId,
  type WaferYieldAnalysis,
} from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';

interface WaferYieldPanelProps {
  waferAnalysis: WaferYieldAnalysis;
  nodeId: ProcessNodeId;
  onChangeNode: (nextNode: ProcessNodeId) => void;
  topologyId: TopologyId;
  onSelectTopology: (tid: TopologyId) => void;
  d0PerCm2: number;
  onChangeD0: (d0: number) => void;
  waferSeedIdx: number;
  onCycleSeed: () => void;
  t: EdaTranslations;
}

export const WaferYieldPanel: React.FC<WaferYieldPanelProps> = ({
  waferAnalysis,
  nodeId,
  onChangeNode,
  topologyId,
  onSelectTopology,
  d0PerCm2,
  onChangeD0,
  waferSeedIdx,
  onCycleSeed,
  t,
}) => {
  return (
    <div className="workbench-grid-two">
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelWaferMapTitle}</h2>
          <button type="button" className="hud-btn active-cyan" onClick={onCycleSeed}>
            {t.btnCycleSeed} #{waferSeedIdx + 1}
          </button>
        </div>

        <div className="panel-body">
          <div className="control-group">
            <div className="control-label-row">
              <span>{t.ctrlFoundryNode}</span>
              <span className="control-val">
                WAFER: ${PROCESS_NODES[nodeId].wafer_cost_usd.toLocaleString()} | ALPHA ={' '}
                {PROCESS_NODES[nodeId].clustering_alpha}
              </span>
            </div>
            <div className="segmented-row">
              {(['5nm_finfet', '3nm_gaa', '2nm_gaa'] as ProcessNodeId[]).map((nid) => (
                <button
                  key={nid}
                  type="button"
                  className={`seg-btn ${nodeId === nid ? 'active-euv' : ''}`}
                  onClick={() => onChangeNode(nid)}
                >
                  {PROCESS_NODES[nid].label}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>{t.ctrlInspectedDie}</span>
              <span className="control-val">
                {TOPOLOGIES[topologyId].single_die_area_mm2} mm2 / DIE
              </span>
            </div>
            <div className="segmented-row">
              {(['monolithic_814', 'dual_410', 'quad_205'] as TopologyId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  className={`seg-btn ${topologyId === tid ? 'active' : ''}`}
                  onClick={() => onSelectTopology(tid)}
                >
                  {TOPOLOGIES[tid].label}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>{t.ctrlDefectDensity}</span>
              <span className="control-val">{d0PerCm2.toFixed(2)} def/cm2</span>
            </div>
            <input
              type="range"
              min={5}
              max={45}
              step={1}
              value={Math.round(d0PerCm2 * 100)}
              onChange={(e) => onChangeD0(Number(e.target.value) / 100)}
              className="eda-slider"
              aria-label="Wafer Defect Density D0"
            />
            <div className="slider-ticks mono">
              <span>0.05 (MATURE)</span>
              <span>0.14 (3nm HVM)</span>
              <span>0.24 (2nm RAMP)</span>
              <span>0.45 (RISK)</span>
            </div>
          </div>

          <WaferYieldSvg wafer={waferAnalysis} t={t} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">{t.panelFinopsTitle}</h2>
          <span className="panel-meta text-emerald">
            4x: -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%
          </span>
        </div>

        <div className="panel-body">
          <div className="kpi-grid-3">
            <div className="kpi-card">
              <span className="kpi-label">{t.kpiNbYield}</span>
              <span className="kpi-value text-emerald">
                {(waferAnalysis.selected.negative_binomial_yield * 100).toFixed(1)}%
              </span>
              <span className="kpi-sub">
                MURPHY: {(waferAnalysis.selected.murphy_yield * 100).toFixed(1)}%
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">{t.kpiCostPerDie}</span>
              <span className="kpi-value text-cyan">
                ${waferAnalysis.selected.cost_per_good_die_usd.toFixed(0)}
              </span>
              <span className="kpi-sub">
                {waferAnalysis.selected.expected_good_dies_per_wafer.toFixed(1)} KGD / WAFER
              </span>
            </div>

            <div className="kpi-card">
              <span className="kpi-label">{t.kpiGoodPkgCost}</span>
              <span className="kpi-value text-euv">
                ${waferAnalysis.selected.total_cost_per_good_package_usd.toFixed(0)}
              </span>
              <span className="kpi-sub">
                {waferAnalysis.selected.transistor_count_billions.toFixed(1)}B TR
              </span>
            </div>
          </div>

          <DisaggregationCostChart wafer={waferAnalysis} t={t} />

          <div className="table-scroll-wrap">
            <table className="eda-table">
              <thead>
                <tr>
                  <th>{t.tblTopology}</th>
                  <th className="num-right">DPW</th>
                  <th className="num-right">{t.tblNbYield}</th>
                  <th className="num-right">{t.tblMurphy}</th>
                  <th className="num-right">{t.tblGoodPkg}</th>
                  <th className="num-right">{t.tblVsMono}</th>
                </tr>
              </thead>
              <tbody>
                {(['monolithic_814', 'dual_410', 'quad_205'] as TopologyId[]).map((tid) => {
                  const row = waferAnalysis.comparisons[tid];
                  return (
                    <tr
                      key={tid}
                      className={tid === topologyId ? 'row-highlight' : ''}
                      onClick={() => onSelectTopology(tid)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>{row.label}</td>
                      <td className="num-right">{row.gross_dies_per_wafer}</td>
                      <td className="num-right">
                        {(row.negative_binomial_yield * 100).toFixed(1)}%
                      </td>
                      <td className="num-right">{(row.murphy_yield * 100).toFixed(1)}%</td>
                      <td className="num-right">
                        ${row.total_cost_per_good_package_usd.toFixed(2)}
                      </td>
                      <td
                        className={`num-right ${
                          row.cost_reduction_vs_monolithic_pct > 0 ? 'text-emerald' : 'text-crimson'
                        }`}
                      >
                        {row.cost_reduction_vs_monolithic_pct > 0
                          ? `-${row.cost_reduction_vs_monolithic_pct.toFixed(1)}%`
                          : t.baselineLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="alarm-banner alarm-emerald">
            <strong>
              {t.verdictDisaggTitle} // {PROCESS_NODES[nodeId].label} @ D0={d0PerCm2.toFixed(2)}
            </strong>
            <span>
              {t.verdictDisaggBody} (
              {(waferAnalysis.comparisons.monolithic_814.negative_binomial_yield * 100).toFixed(1)}%
              -&gt; {(waferAnalysis.comparisons.quad_205.negative_binomial_yield * 100).toFixed(1)}
              %, ${waferAnalysis.comparisons.monolithic_814.total_cost_per_good_package_usd.toFixed(0)}{' '}
              -&gt; ${waferAnalysis.comparisons.quad_205.total_cost_per_good_package_usd.toFixed(0)},
              -{waferAnalysis.quad_disaggregation_savings_pct.toFixed(1)}%).
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};

export default WaferYieldPanel;
