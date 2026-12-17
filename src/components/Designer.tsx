import { T } from '@/components/Preferences';
import { useState } from 'react';
import { origins, type Design } from '@/lib/design';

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
      <p>
        Drag an element or use arrow keys to move it. The QR opens the verifier. Check for overlaps
        before saving.
      </p>
      <div
        className={
          'design-preview relative aspect-[842/595] bg-white text-slate-900 border-4 ' +
          (design.layout === 'classic' ? 'border-double font-serif' : 'border-l-8')
        }
        style={{ borderColor: design.accent, containerType: 'inline-size' }}
      >
        {(Object.keys(origins) as (keyof typeof origins)[]).map((key) => {
          const point = (design.positions || origins)[key];
          function move(x: number, y: number) {
            onChange({
              ...design,
              positions: {
                ...(design.positions || origins),
                [key]: { x: Math.min(90, Math.max(10, x)), y: Math.min(86, Math.max(12, y)) },
              },
            });
          }
          return (
            <button
              type="button"
              key={key}
              aria-label={'Move ' + key}
              className="absolute -translate-x-1/2 -translate-y-1/2 touch-none select-none cursor-move border border-dashed border-violet-300 truncate hover:bg-violet-100"
              style={{
                left: point.x + '%',
                top: point.y + '%',
                fontSize: key === 'title' ? '4cqw' : '2.6cqw',
                maxWidth: Math.min(point.x, 100 - point.x) * 2 - 6 + '%',
              }}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const b = e.currentTarget.parentElement!.getBoundingClientRect();
                move(((e.clientX - b.left) * 100) / b.width, ((e.clientY - b.top) * 100) / b.height);
              }}
              onKeyDown={(e) => {
                if (e.key.startsWith('Arrow')) {
                  e.preventDefault();
                  move(
                    point.x + Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
                    point.y + Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'),
                  );
                }
              }}
            >
              {key === 'logo' ? (
                design.logo ? (
                  <span
                    className="block size-[6cqw] bg-contain bg-center bg-no-repeat"
                    style={{ backgroundImage: 'url(' + design.logo + ')' }}
                  />
                ) : (
                  'Logo'
                )
              ) : key === 'signer' ? (
                design.signer || 'Authorized issuer'
              ) : key === 'qr' ? (
                '▦ QR'
              ) : (
                title || 'Certificate of completion'
              )}
            </button>
          );
        })}
        <div className="pointer-events-none text-center text-[2.2cqw]">
          <p className="absolute top-[19%] w-full">{institute}</p>
          <p className="absolute top-[42%] w-full text-[4cqw]">Alex Lee</p>
          <p className="absolute top-[56%] w-full">Certificate summary</p>
        </div>
      </div>
      <button
        type="button"
        className="font-bold text-brand-700"
        onClick={() => onChange({ ...design, positions: origins })}
      >
        Reset positions and include verifier QR
      </button>
    </fieldset>
  );
}
