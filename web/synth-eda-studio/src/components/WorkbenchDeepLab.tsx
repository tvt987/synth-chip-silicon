import React, { useState } from 'react';
import {
  type BspdnPowerSignoffResult,
  type CmosPowerBreakdownResult,
  type ElmoreStaTimingResult,
  type HighNaWarpageResult,
  type LithoNodeId,
  type PdnArchitectureId,
  type ProcessNodeId,
  type RentsRuleWirelengthResult,
  type SiliconSignoffReport,
  type SubstrateTypeId,
  type ThermalGridResult,
  type TopologyId,
  type UciePackageTierId,
  type WaferYieldAnalysis,
} from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';
import { BspdnPowerEmPanel } from './BspdnPowerEmPanel';
import { HighNaWarpagePanel } from './HighNaWarpagePanel';
import { StaPowerTimingPanel } from './StaPowerTimingPanel';
import { UcieDefExportPanel } from './UcieDefExportPanel';
import { WaferYieldPanel } from './WaferYieldPanel';

export type DeepLabSectionId = 'sta_thermal' | 'wafer_finops' | 'bspdn_em' | 'highna_warpage' | 'ucie_export';

export interface WorkbenchDeepLabProps {
  activeSection: DeepLabSectionId;
  onSelectSection: (section: DeepLabSectionId) => void;
  thermal: ThermalGridResult;
  waferAnalysis: WaferYieldAnalysis;
  signoffReport: SiliconSignoffReport;
  powerSignoff: BspdnPowerSignoffResult;
  highNaResult: HighNaWarpageResult;
  rentWirelength: RentsRuleWirelengthResult;
  staTiming: ElmoreStaTimingResult;
  cmosPower: CmosPowerBreakdownResult;
  nodeId: ProcessNodeId;
  onChangeNode: (nextNode: ProcessNodeId) => void;
  topologyId: TopologyId;
  onSelectTopology: (tid: TopologyId) => void;
  d0PerCm2: number;
  onChangeD0: (d0: number) => void;
  waferSeedIdx: number;
  onCycleSeed: () => void;
  ucieTier: UciePackageTierId;
  onSelectUcieTier: (tier: UciePackageTierId) => void;
  ucieDataRate: number;
  onChangeUcieDataRate: (rate: number) => void;
  ucieUtilization: number;
  onChangeUcieUtilization: (util: number) => void;
  pdnArch: PdnArchitectureId;
  onSelectPdnArch: (arch: PdnArchitectureId) => void;
  vddV: number;
  onChangeVddV: (vdd: number) => void;
  computeTdpW: number;
  onChangeComputeTdpW: (tdp: number) => void;
  syncFeaTj: boolean;
  onToggleSyncFeaTj: (sync: boolean) => void;
  manualTjC: number;
  onChangeManualTjC: (tj: number) => void;
  diDtBurst: number;
  onChangeDiDtBurst: (burst: number) => void;
  onApplyPowerPreset: (preset: 'fspdn_fail' | 'powervia_pass' | 'em_stress') => void;
  lithoNodeId: LithoNodeId;
  onSelectLithoNode: (node: LithoNodeId) => void;
  waferVolumeK: number;
  onChangeWaferVolumeK: (vol: number) => void;
  doseMjCm2: number;
  onChangeDoseMjCm2: (dose: number) => void;
  reticleMult: number;
  onChangeReticleMult: (mult: number) => void;
  substrateType: SubstrateTypeId;
  onSelectSubstrate: (sub: SubstrateTypeId) => void;
  reflowTempC: number;
  onChangeReflowTempC: (temp: number) => void;
  onApplyHighNaPreset: (preset: 'a14_organic_fail' | 'a14_glass_pass' | 'n3_crossover') => void;
  clockFreqGhz: number;
  onChangeClockFreqGhz: (ghz: number) => void;
  rentExponentP: number;
  onChangeRentExponentP: (p: number) => void;
  activityAlpha: number;
  onChangeActivityAlpha: (alpha: number) => void;
  t: EdaTranslations;
}

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const WorkbenchDeepLab: React.FC<WorkbenchDeepLabProps> = ({
  activeSection,
  onSelectSection,
  thermal,
  waferAnalysis,
  signoffReport,
  powerSignoff,
  highNaResult,
  rentWirelength,
  staTiming,
  cmosPower,
  nodeId,
  onChangeNode,
  topologyId,
  onSelectTopology,
  d0PerCm2,
  onChangeD0,
  waferSeedIdx,
  onCycleSeed,
  ucieTier,
  onSelectUcieTier,
  ucieDataRate,
  onChangeUcieDataRate,
  ucieUtilization,
  onChangeUcieUtilization,
  pdnArch,
  onSelectPdnArch,
  vddV,
  onChangeVddV,
  computeTdpW,
  onChangeComputeTdpW,
  syncFeaTj,
  onToggleSyncFeaTj,
  manualTjC,
  onChangeManualTjC,
  diDtBurst,
  onChangeDiDtBurst,
  onApplyPowerPreset,
  lithoNodeId,
  onSelectLithoNode,
  waferVolumeK,
  onChangeWaferVolumeK,
  doseMjCm2,
  onChangeDoseMjCm2,
  reticleMult,
  onChangeReticleMult,
  substrateType,
  onSelectSubstrate,
  reflowTempC,
  onChangeReflowTempC,
  onApplyHighNaPreset,
  clockFreqGhz,
  onChangeClockFreqGhz,
  rentExponentP,
  onChangeRentExponentP,
  activityAlpha,
  onChangeActivityAlpha,
  t,
}) => {
  const [exportStatus, setExportStatus] = useState<string>('');

  const handleExportOpenAccess = () => {
    const oaPayload = {
      schema: 'openaccess.2.2.synth-chip-silicon.v4',
      design: `SYNTH_COWOS_L_${topologyId.toUpperCase()}`,
      process_node: nodeId,
      wafer_finops: waferAnalysis.selected,
      thermal_fea: thermal.telemetry,
      rent_wirelength: rentWirelength,
      elmore_sta: staTiming,
      cmos_power: cmosPower,
      bspdn_signoff: powerSignoff.selected,
      high_na_warpage: highNaResult.warpage_summary,
      ucie_interconnect: signoffReport.ucie_summary,
    };
    downloadBlob(
      `synth_openaccess_${topologyId}_${nodeId}.oa.json`,
      JSON.stringify(oaPayload, null, 2),
      'application/json;charset=utf-8'
    );
    setExportStatus(t.exportedOpenAccess);
    window.setTimeout(() => setExportStatus(''), 2200);
  };

  const handlePrintA4Pdf = () => {
    setExportStatus(t.exportedA4Pdf);
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    window.setTimeout(() => setExportStatus(''), 2200);
  };

  return (
    <section className="deep-workbench-body" aria-label="Deep Silicon Engineering Workbenches">
      {/* Compact Unified Export Strip */}
      <div className="deep-action-bar">
        <div className="deep-section-pills" role="tablist" aria-label="Silicon Engineering Modules">
          {(
            [
              ['sta_thermal', t.labStaThermal],
              ['wafer_finops', t.labWaferFinops],
              ['bspdn_em', t.labBspdnEm],
              ['highna_warpage', t.labHighNaWarp],
              ['ucie_export', t.labUcieExport],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeSection === id}
              data-testid={`lab-${id}`}
              className={`deep-pill-btn ${activeSection === id ? 'active' : ''}`}
              onClick={() => onSelectSection(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="deep-export-cluster">
          {exportStatus && <span className="export-toast mono">{exportStatus}</span>}
          <button type="button" className="action-btn secondary" onClick={handleExportOpenAccess}>
            {t.btnExportOpenAccess}
          </button>
          <button type="button" className="action-btn" onClick={handlePrintA4Pdf}>
            {t.btnExportA4Pdf}
          </button>
        </div>
      </div>

      {activeSection === 'sta_thermal' && (
        <StaPowerTimingPanel
          thermal={thermal}
          rent={rentWirelength}
          sta={staTiming}
          cmos={cmosPower}
          clockFreqGhz={clockFreqGhz}
          onChangeClockFreqGhz={onChangeClockFreqGhz}
          rentExponentP={rentExponentP}
          onChangeRentExponentP={onChangeRentExponentP}
          activityAlpha={activityAlpha}
          onChangeActivityAlpha={onChangeActivityAlpha}
          t={t}
        />
      )}

      {activeSection === 'wafer_finops' && (
        <WaferYieldPanel
          waferAnalysis={waferAnalysis}
          nodeId={nodeId}
          onChangeNode={onChangeNode}
          topologyId={topologyId}
          onSelectTopology={onSelectTopology}
          d0PerCm2={d0PerCm2}
          onChangeD0={onChangeD0}
          waferSeedIdx={waferSeedIdx}
          onCycleSeed={onCycleSeed}
          t={t}
        />
      )}

      {activeSection === 'bspdn_em' && (
        <BspdnPowerEmPanel
          powerSignoff={powerSignoff}
          pdnArch={pdnArch}
          onSelectPdnArch={onSelectPdnArch}
          vddV={vddV}
          onChangeVddV={onChangeVddV}
          computeTdpW={computeTdpW}
          onChangeComputeTdpW={onChangeComputeTdpW}
          syncFeaTj={syncFeaTj}
          onToggleSyncFeaTj={onToggleSyncFeaTj}
          feaTjMaxC={thermal.telemetry.tj_max_c}
          manualTjC={manualTjC}
          onChangeManualTjC={onChangeManualTjC}
          diDtBurst={diDtBurst}
          onChangeDiDtBurst={onChangeDiDtBurst}
          onApplyPreset={onApplyPowerPreset}
          t={t}
        />
      )}

      {activeSection === 'highna_warpage' && (
        <HighNaWarpagePanel
          result={highNaResult}
          lithoNodeId={lithoNodeId}
          onSelectLithoNode={onSelectLithoNode}
          waferVolumeK={waferVolumeK}
          onChangeWaferVolumeK={onChangeWaferVolumeK}
          doseMjCm2={doseMjCm2}
          onChangeDoseMjCm2={onChangeDoseMjCm2}
          reticleMult={reticleMult}
          onChangeReticleMult={onChangeReticleMult}
          substrateType={substrateType}
          onSelectSubstrate={onSelectSubstrate}
          reflowTempC={reflowTempC}
          onChangeReflowTempC={onChangeReflowTempC}
          onApplyPreset={onApplyHighNaPreset}
          t={t}
        />
      )}

      {activeSection === 'ucie_export' && (
        <UcieDefExportPanel
          signoff={signoffReport}
          ucieTier={ucieTier}
          onSelectUcieTier={onSelectUcieTier}
          ucieDataRate={ucieDataRate}
          onChangeUcieDataRate={onChangeUcieDataRate}
          ucieUtilization={ucieUtilization}
          onChangeUcieUtilization={onChangeUcieUtilization}
          t={t}
        />
      )}
    </section>
  );
};

export default WorkbenchDeepLab;
