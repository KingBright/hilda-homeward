import { useState } from 'react';
import { useGameStore } from '../state/gameStore';
import { StorybookDialog } from './utils/dialogHelpers';

export interface PauseModalProps {
  open: boolean;
  onClose: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({ open, onClose, onReturnTitle }: PauseModalProps) {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const persistSave = useGameStore((s) => s.persistSave);
  const exportSaveJson = useGameStore((s) => s.exportSaveJson);
  const importSaveJson = useGameStore((s) => s.importSaveJson);
  const showToast = useGameStore((s) => s.showToast);

  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const handleSaveNow = async () => {
    await persistSave();
    showToast('旅途进度已安全写入双备份存档！', 'bookmark');
  };

  const handleExport = async () => {
    const json = exportSaveJson();
    try {
      await navigator.clipboard.writeText(json);
      showToast('存档 JSON 已复制到剪贴板！', 'copy');
    } catch {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hilda-homeward-v5-save.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('已下载存档 JSON 文件！', 'download');
    }
  };

  const handleImport = () => {
    if (!importText.trim()) return;
    const res = importSaveJson(importText);
    if (res.ok) {
      setImportFeedback('导入成功，正在恢复归途现场！');
      setImportText('');
      onClose();
    } else {
      setImportFeedback(`导入失败：${res.error ?? '存档格式无效'}`);
    }
  };

  return (
    <StorybookDialog
      open={open}
      onClose={onClose}
      title="旅途歇脚 · 设置与存档"
      subtitle="随时保存进度、调整音景与动态无障碍选项"
      variant="compact"
      lightDismiss
    >
      <div className="settings-section">
        <div className="settings-row">
          <label htmlFor="set-mute"><strong>音景与拟音</strong></label>
          <button
            id="set-mute"
            type="button"
            className={`sb-btn ${settings.muted ? 'sb-btn-soft' : 'sb-btn-accent'}`}
            onClick={() => updateSettings({ muted: !settings.muted })}
          >
            {settings.muted ? '🔇 已静音' : '🔊 开启中'}
          </button>
        </div>

        <div className="settings-row">
          <label htmlFor="set-vol"><strong>总音量 ({Math.round(settings.masterVolume * 100)}%)</strong></label>
          <input
            id="set-vol"
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.masterVolume * 100)}
            onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) / 100 })}
            style={{ inlineSize: '180px', accentColor: 'var(--sb-ochre)' }}
          />
        </div>

        <div className="settings-row">
          <label htmlFor="set-motion"><strong>柔和动态（减少晃动与粒子）</strong></label>
          <button
            id="set-motion"
            type="button"
            className={`sb-btn ${settings.reducedMotion ? 'sb-btn-accent' : 'sb-btn-soft'}`}
            aria-pressed={settings.reducedMotion}
            onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
          >
            {settings.reducedMotion ? '已开启柔和动态' : '标准绘本动态'}
          </button>
        </div>

        <div className="settings-row">
          <span><strong>对话演出速度</strong></span>
          <div className="pz-btn-row">
            {(['normal', 'fast', 'instant'] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                className={`sb-btn ${settings.textSpeed === speed ? 'sb-btn-primary' : 'sb-btn-soft'}`}
                onClick={() => updateSettings({ textSpeed: speed })}
              >
                {speed === 'normal' ? '舒缓' : speed === 'fast' ? '轻快' : '瞬间显示'}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-row">
          <span><strong>存档管理 (V5 双写)</strong></span>
          <div className="pz-btn-row">
            <button type="button" className="sb-btn sb-btn-primary" onClick={() => void handleSaveNow()}>
              💾 立即保存
            </button>
            <button type="button" className="sb-btn sb-btn-soft" onClick={() => void handleExport()}>
              📤 导出 JSON
            </button>
          </div>
        </div>

        <div className="pz-control-box">
          <label className="pz-label" htmlFor="save-import-box">粘贴存档 JSON 恢复进度</label>
          <textarea
            id="save-import-box"
            rows={2}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"version":5,"schema":"hilda-homeward-v5",...}'
            style={{
              inlineSize: '100%',
              borderRadius: '8px',
              border: '1.5px solid var(--sb-border-ink)',
              padding: '0.45rem',
              fontFamily: 'monospace',
              fontSize: '0.8rem',
            }}
          />
          <div className="pz-btn-row">
            <button type="button" className="sb-btn sb-btn-soft" onClick={handleImport}>
              📥 导入并恢复
            </button>
            {importFeedback && <span style={{ fontSize: '0.82rem' }}>{importFeedback}</span>}
          </div>
        </div>

        <div className="pz-btn-row" style={{ justifyContent: 'space-between', marginTop: '0.35rem' }}>
          <button
            type="button"
            className="sb-btn sb-btn-soft"
            onClick={() => {
              onClose();
              onReturnTitle();
            }}
          >
            ← 返回主标题页
          </button>
          <button type="button" className="sb-btn sb-btn-primary" onClick={onClose}>
            继续探索归途
          </button>
        </div>
      </div>
    </StorybookDialog>
  );
}
