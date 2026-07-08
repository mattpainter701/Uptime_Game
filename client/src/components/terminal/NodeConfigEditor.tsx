import { useCallback, useEffect, useState } from 'react';
import { ConfigTextEditor } from '../editor/ConfigTextEditor';

interface NodeConfigEditorProps {
  nodeId: string;
  initialConfig: string;
  onSave: (config: string) => Promise<void>;
  onClose: () => void;
}

export function NodeConfigEditor({ nodeId, initialConfig, onSave, onClose }: NodeConfigEditorProps) {
  const [config, setConfig] = useState(initialConfig);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    setConfig(initialConfig);
  }, [initialConfig]);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setSaveMessage(null);
    try {
      await onSave(config);
      setSaveMessage(`Configuration for node ${nodeId} saved successfully.`);
    } catch (error) {
      console.error('Failed to save configuration:', error);
      setSaveMessage('Failed to save configuration.');
    } finally {
      setIsSaving(false);
    }
  }, [config, nodeId, onSave]);

  return (
    <div className="node-config-editor p-4 bg-gray-800 rounded-lg">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-white">Node Configuration - {nodeId}</h3>
        <button type="button" onClick={onClose} className="text-gray-400 hover:text-white" aria-label="Close config editor">
          ✕
        </button>
      </div>

      <ConfigTextEditor
        value={config}
        onChange={setConfig}
        onSaveShortcut={handleSave}
        heightClassName="h-64"
        textareaClassName="bg-gray-700 text-white border-gray-600 focus:ring-blue-500"
      />

      {saveMessage && <p className="mt-3 text-sm text-gray-300">{saveMessage}</p>}

      <div className="flex space-x-2 mt-4">
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className={`px-4 py-2 rounded ${isSaving ? 'bg-gray-600 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'} text-white`}
        >
          {isSaving ? 'Saving...' : 'Save (Ctrl+S)'}
        </button>

        <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded">
          Cancel
        </button>
      </div>
    </div>
  );
}

export default NodeConfigEditor;
