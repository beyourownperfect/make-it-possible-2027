// A one-line title that wraps instead of cutting long text off. The hidden copy in
// .grow-title::after sizes the box, so no measuring is needed.

interface GrowingTitleProps {
  value: string;
  onChange: (next: string) => void;
  label: string;
  maxLength: number;
  className?: string;
  placeholder?: string;
  /** For a field that appears because someone asked to type. */
  autoFocus?: boolean;
  onBlur?: () => void;
}

export function GrowingTitle({
  value,
  onChange,
  label,
  maxLength,
  className = '',
  placeholder,
  autoFocus,
  onBlur,
}: GrowingTitleProps) {
  return (
    <div className={`grow-title ${className}`} data-value={value || placeholder}>
      <textarea
        rows={1}
        value={value}
        // Pasted line breaks would turn a title into a paragraph
        onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, ' '))}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        maxLength={maxLength}
        aria-label={label}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onBlur={onBlur}
      />
    </div>
  );
}
