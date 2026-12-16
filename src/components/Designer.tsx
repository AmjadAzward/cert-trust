import { T } from '@/components/Preferences';
import { useState } from 'react';
import type { Design } from '@/lib/design';

export function Designer({
  design,
  onChange,
  title,
  institute,
}: {
  design: Design;
  onChange: (value: Design) => void;
  title: string;
  institute: string;
}) {
  const [error, setError] = useState('');
  async function logo(file: File) {
    try {
      if (file.size > 5000000) throw new Error();
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const ratio = Math.min(160 / image.width, 160 / image.height);
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      onChange({ ...design, logo: canvas.toDataURL() });
      setError('');
    } catch {
      setError('Choose a PNG or JPEG under 5 MB.');
    }
  }
  return (
    <fieldset className="min-w-0 space-y-3 text-sm">
      <legend className="font-bold">
        <T>{'Certificate design'}</T>
      </legend>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="color"
          aria-label="Accent color"
          value={design.accent}
          onChange={(e) => onChange({ ...design, accent: e.target.value })}
        />
        <select
          aria-label="Layout"
          value={design.layout}
          onChange={(e) => onChange({ ...design, layout: e.target.value as Design['layout'] })}
        >
          <option value="classic">
            <T>{'Classic'}</T>
          </option>
          <option value="modern">
            <T>{'Modern'}</T>
          </option>
        </select>
        <input
          aria-label="Signer name"
          maxLength={70}
          placeholder="Signer name"
          className="w-full min-w-0 basis-full rounded-lg border border-slate-200 p-2"
          value={design.signer}
          onChange={(e) => onChange({ ...design, signer: e.target.value })}
        />
      </div>
      <label className="block">
        <T>{'Logo'}</T>{' '}
        <input
          type="file"
          className="max-w-full"
          accept="image/png,image/jpeg"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void logo(file);
          }}
        />
      </label>
      {design.logo && (
        <button type="button" onClick={() => onChange({ ...design, logo: undefined })}>
          <T>{'Remove logo'}</T>
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <div
        className={`design-preview space-y-3 bg-white p-6 text-slate-900 ${design.layout === 'classic' ? 'border-4 border-double text-center font-serif' : 'border-l-8'}`}
        style={{ borderColor: design.accent }}
      >
        {design.logo && (
          <span
            className="inline-block size-12 bg-contain bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${design.logo})` }}
          />
        )}
        <p className="text-xs uppercase tracking-wide">{institute}</p>
        <h3 className="text-xl font-bold">{title || 'Certificate of completion'}</h3>
        <p>Awarded to Alex Lee</p>
        <p className="font-serif italic">{design.signer || 'Authorized issuer'}</p>
      </div>
    </fieldset>
  );
}
