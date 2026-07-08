import { useCallback, useEffect, useState } from 'react';
import { ConfigTextEditor } from '../editor/ConfigTextEditor';

interface NodeConfigEditorProps {
  initialConfig: string;
  onSave: (config: string) => void;
  nodeId: string;
}

export function NodeConfigEditor({ initialConfig, onSave, nodeId }: NodeConfigEditorProps) {
  const [config, setConfig] = useState(initialConfig);

  useEffect(() => {
    setConfig(initialConfig);
  }, [initialConfig]);

  const handleSave = useCallback(() => {
    onSave(config);
  }, [config, onSave]);

  return (
    <div className="node-config-editor p-4 bg-gray-800 rounded-lg">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-white">Node Configuration - {nodeId}</h3>
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors"
        >
          Save Config
        </button>
      </div>

      <ConfigTextEditor value={config} onChange={setConfig} onSaveShortcut={handleSave} />
    </div>
  );
}

export default NodeConfigEditor;
