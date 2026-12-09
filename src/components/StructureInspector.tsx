import type { BoneLandmarkInstance } from '../data/boneLandmarks';
import {
  BODY_REGION_LABELS_TR,
  LATERALITY_LABELS_TR,
  SYSTEM_LABELS_TR,
  VESSEL_KIND_LABELS_TR,
  type AnatomyStructure,
} from '../types/anatomy';

export interface StructureInspectorProps {
  structure: AnatomyStructure | null;
  landmark?: BoneLandmarkInstance | null;
  landmarks?: readonly BoneLandmarkInstance[];
  onSelectLandmark?: (landmark: BoneLandmarkInstance) => void;
  onFocusSelection: () => void;
  onClearSelection: () => void;
}

export function StructureInspector({
  structure,
  landmark = null,
  landmarks = [],
  onSelectLandmark,
  onFocusSelection,
  onClearSelection,
}: StructureInspectorProps) {
  return (
    <aside
      className="panel-card inspector-card"
      data-testid="structure-inspector"
      aria-label="Seçili Anatomik Yapı İnceleyici"
    >
      <div className="panel-header">
        <h2 className="panel-title">Yapı İnceleme</h2>
      </div>

      {!structure ? (
        <div className="inspector-empty" data-testid="inspector-empty">
          <div className="inspector-empty-badge">Tıbbi Atlas Rehberi</div>
          <p className="inspector-empty-title">Henüz bir anatomik yapı seçilmedi.</p>
          <p className="inspector-empty-desc">
            3B model üzerinde bir kemik, kas veya damara tıklayarak ya da sol dizinden bir yapı
            seçerek <em>Terminologia Anatomica</em> Latince ve Türkçe adlandırmalarını
            inceleyebilirsiniz.
          </p>
          <ul className="inspector-tips">
            <li>
              <strong>Döndür / Yakınlaştır:</strong> Sol tuş ile sürükleyin, tekerlek ile
              yakınlaşın.
            </li>
            <li>
              <strong>Derin Katmanlar:</strong> Alttaki damar ve kemiklere tıklamak için sol
              panelden <em>Kas Sistemi</em> katmanını gizleyin.
            </li>
            <li>
              <strong>Kemik Bölümleri:</strong> Bir kemiği seçtiğinizde üzerindeki çıkıntı,
              fossa ve eklem yüzleri işaretçi olarak görünür; adlarına tıklayarak yakından
              inceleyebilirsiniz.
            </li>
          </ul>
        </div>
      ) : (
        <div className="inspector-details">
          {landmark && (
            <div className="landmark-detail-card" data-testid="landmark-detail">
              <span className="landmark-detail-badge">Kemik Bölümü</span>
              <h3
                className="landmark-detail-title"
                data-testid="selected-landmark-turkish-name"
              >
                {landmark.turkishName}
              </h3>
              <p
                className="landmark-detail-latin"
                data-testid="selected-landmark-latin-name"
              >
                {landmark.latinName}
              </p>
              <p className="landmark-detail-desc" data-testid="selected-landmark-summary">
                {landmark.description}
              </p>
              <p className="landmark-detail-parent">
                <span>Bulunduğu kemik:</span> {landmark.boneTurkishName}
              </p>
            </div>
          )}

          <div className="inspector-name-block">
            <h3 className="inspector-turkish-name" data-testid="selected-turkish-name">
              {structure.turkishName}
            </h3>
            <p className="inspector-latin-name" data-testid="selected-latin-name">
              {structure.latinName}
            </p>
          </div>

          <dl className="inspector-meta-grid">
            <div className="inspector-meta-row">
              <dt>Sistem</dt>
              <dd data-testid="selected-system">
                {structure.vesselKind
                  ? `${SYSTEM_LABELS_TR[structure.system]} · ${VESSEL_KIND_LABELS_TR[structure.vesselKind]}`
                  : SYSTEM_LABELS_TR[structure.system]}
              </dd>
            </div>
            <div className="inspector-meta-row">
              <dt>Bölge</dt>
              <dd data-testid="selected-region">
                {`${BODY_REGION_LABELS_TR[structure.region]} · ${structure.subregionTurkish}`}
              </dd>
            </div>
            <div className="inspector-meta-row">
              <dt>Taraf</dt>
              <dd data-testid="selected-laterality">
                {LATERALITY_LABELS_TR[structure.laterality]}
              </dd>
            </div>
          </dl>

          <div className="inspector-summary-block">
            <h4 className="inspector-summary-heading">Anatomik ve Klinik Özet</h4>
            <p className="inspector-summary-text" data-testid="selected-summary">
              {structure.educationalSummary}
            </p>
          </div>

          {landmarks.length > 0 && (
            <div className="landmark-list-block" data-testid="landmark-list">
              <div className="landmark-list-header">
                <h4 className="inspector-summary-heading">Kemik Bölümleri</h4>
                <span className="landmark-count-badge">{landmarks.length}</span>
              </div>
              <p className="landmark-list-hint">
                3B modeldeki işaretçiye veya aşağıdaki ada tıklayarak bölümü yakından
                inceleyin.
              </p>
              <div className="landmark-chip-row">
                {landmarks.map((item) => {
                  const isActive = landmark?.instanceId === item.instanceId;
                  return (
                    <button
                      key={item.instanceId}
                      type="button"
                      className={`landmark-chip ${isActive ? 'is-active' : ''}`}
                      data-testid={`landmark-chip-${item.instanceId}`}
                      aria-pressed={isActive}
                      title={`${item.turkishName} — ${item.latinName}`}
                      onClick={() => onSelectLandmark?.(item)}
                    >
                      <span className="landmark-chip-tr">{item.turkishName}</span>
                      <span className="landmark-chip-la">{item.latinName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="inspector-actions">
            <button
              type="button"
              className="btn-primary"
              data-testid="focus-selection-btn"
              onClick={onFocusSelection}
            >
              Yapıya Odaklan
            </button>
            <button
              type="button"
              className="btn-secondary"
              data-testid="clear-selection-btn"
              onClick={onClearSelection}
            >
              Seçimi Temizle
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
