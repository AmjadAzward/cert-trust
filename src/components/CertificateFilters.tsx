import { T, usePreferences } from '@/components/Preferences';
import { Search } from 'lucide-react';
import { defaultFilters } from '@/lib/certificateLookup';

interface Props {
  filters: typeof defaultFilters;
  onChange: (filters: typeof defaultFilters) => void;
  count: number;
  total: number;
  placeholder: string;
}

export function CertificateFilters({ filters, onChange, count, total, placeholder }: Props) {
  const { translate } = usePreferences();
  const control = 'min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm';
  return (
    <section
      aria-label="Find certificates"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="grid gap-2 md:grid-cols-[1fr_auto_auto]">
        <label className="relative">
          <Search size={17} className="absolute left-3 top-3.5 text-slate-500" />
          <input
            type="search"
            aria-label="Search certificates"
            placeholder={translate(placeholder)}
            className={`${control} w-full pl-10`}
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
          />
        </label>
        <select
          className={control}
          aria-label="Certificate status"
          value={filters.status}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
        >
          <option value="all">
            <T>{'All statuses'}</T>
          </option>
          <option value="valid">
            <T>{'Valid'}</T>
          </option>
          <option value="expired">
            <T>{'Expired'}</T>
          </option>
          <option value="revoked">
            <T>{'Revoked'}</T>
          </option>
        </select>
        <select
          className={control}
          aria-label="Sort certificates"
          value={filters.sort}
          onChange={(e) => onChange({ ...filters, sort: e.target.value })}
        >
          <option value="newest">
            <T>{'Newest first'}</T>
          </option>
          <option value="oldest">
            <T>{'Oldest first'}</T>
          </option>
          <option value="title">
            <T>{'Title A–Z'}</T>
          </option>
        </select>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
        <span role="status">
          {count ? `${count} / ${total}` : translate('No matching certificates')}
        </span>
        <button
          type="button"
          className="cursor-pointer font-bold text-brand-700 hover:underline"
          onClick={() => onChange(defaultFilters)}
        >
          <T>{'Reset filters'}</T>
        </button>
      </div>
    </section>
  );
}
