import { useEffect, useRef, useState } from 'react';
import { searchReplace } from '../../utils/configSearchReplace';

interface ConfigTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  heightClassName?: string;
  textareaClassName?: string;
  placeholder?: string;
  enableReplace?: boolean;
  onSaveShortcut?: () => void;
}

export function ConfigTextEditor({
  value,
  onChange,
  heightClassName = 'h-96',
  textareaClassName = 'bg-gray-900 text-green-400 border-gray-700 focus:ring-blue-500',
  placeholder = 'Enter node configuration...',
  enableReplace = false,
  onSaveShortcut,
}: ConfigTextEditorProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 10);
      }

      if (onSaveShortcut && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        onSaveShortcut();
      }
    };

    const textarea = textareaRef.current;
    textarea?.addEventListener('keydown', handleKeyDown);
    return () => textarea?.removeEventListener('keydown', handleKeyDown);
  }, [onSaveShortcut]);

  const selectNextMatch = () => {
    if (!textareaRef.current || !searchTerm) return;

    const text = textareaRef.current.value;
    const matchIndex = text.toLowerCase().indexOf(searchTerm.toLowerCase());
    if (matchIndex < 0) return;

    textareaRef.current.focus();
    textareaRef.current.setSelectionRange(matchIndex, matchIndex + searchTerm.length);
  };

  const replaceNext = () => {
    const { result, count } = searchReplace(value, searchTerm, replaceTerm, 'next');
    if (count > 0) onChange(result);
  };

  const replaceAll = () => {
    const { result, count } = searchReplace(value, searchTerm, replaceTerm, 'all');
    if (count > 0) onChange(result);
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center text-sm text-gray-300">
        <span>Shortcuts: Ctrl+F Search{onSaveShortcut ? ', Ctrl+S Save' : ''}</span>
        <button
          type="button"
          onClick={() => setSearchOpen((open) => !open)}
          className="px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white rounded"
        >
          {searchOpen ? 'Close Search' : 'Search'}
        </button>
      </div>

      {searchOpen && (
        <div className="flex flex-wrap gap-2 p-2 bg-gray-700 rounded">
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search in config..."
            className="flex-1 min-w-48 px-3 py-2 bg-gray-800 text-white rounded border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {enableReplace && (
            <input
              type="text"
              value={replaceTerm}
              onChange={(event) => setReplaceTerm(event.target.value)}
              placeholder="Replace with..."
              className="flex-1 min-w-48 px-3 py-2 bg-gray-800 text-white rounded border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}
          <button type="button" onClick={selectNextMatch} disabled={!searchTerm} className="px-3 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded">
            Find
          </button>
          {enableReplace && (
            <>
              <button type="button" onClick={replaceNext} disabled={!searchTerm} className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded">
                Replace Next
              </button>
              <button type="button" onClick={replaceAll} disabled={!searchTerm} className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded">
                Replace All
              </button>
            </>
          )}
        </div>
      )}

      <textarea
        ref={textareaRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full ${heightClassName} p-3 font-mono text-sm rounded border focus:outline-none focus:ring-2 resize-none ${textareaClassName}`}
        placeholder={placeholder}
        spellCheck={false}
      />
    </div>
  );
}

export default ConfigTextEditor;
