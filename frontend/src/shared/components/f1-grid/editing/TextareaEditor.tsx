import type { KeyboardEvent } from 'react';

type TextareaEditorProps = {
  value: string;
  label: string;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
};

export function TextareaEditor({
  value,
  label,
  onChange,
  onKeyDown,
}: TextareaEditorProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
      event.stopPropagation();
      return;
    }

    onKeyDown(event);
  };

  return (
    <textarea
      aria-label={label}
      autoFocus
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      onKeyDown={handleKeyDown}
      style={{
        width: '100%',
        height: '100%',
        minHeight: 0,
        boxSizing: 'border-box',
        resize: 'none',
        padding: '4px 6px',
        border: 0,
        outline: 0,
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
      }}
    />
  );
}
