import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  strong?: boolean;
  onPhoto: (file: File) => void;
}

/** Phones ask by themselves whether to use the camera or a picture that is there already. */
export function PhotoButton({ children, strong = false, onPhoto }: Props) {
  return (
    <label className={`button ${strong ? 'strong' : ''}`}>
      {children}
      <input
        className="hidden"
        type="file"
        accept="image/*"
        onChange={({ target }) => {
          const file = target.files?.[0];
          target.value = '';
          if (file) onPhoto(file);
        }}
      />
    </label>
  );
}
