import { useEffect, useState } from 'react';
import { ConfigTextEditor } from '../editor/ConfigTextEditor';

interface ConfigEditorProps {
  config: string;
  onChange: (newConfig: string) => void;
}

export function ConfigEditor({ config, onChange }: ConfigEditorProps) {
  const [editorValue, setEditorValue] = useState(config);

  useEffect(() => {
    setEditorValue(config);
  }, [config]);

  const handleChange = (newConfig: string) => {
    setEditorValue(newConfig);
    onChange(newConfig);
  };

  return (
    <div className="config-editor h-[400px] border border-gray-300 rounded overflow-hidden p-3 bg-gray-800">
      <ConfigTextEditor
        value={editorValue}
        onChange={handleChange}
        enableReplace
        heightClassName="h-[315px]"
        textareaClassName="bg-white text-gray-900 border-gray-300 focus:ring-blue-500"
      />
    </div>
  );
}

export default ConfigEditor;
