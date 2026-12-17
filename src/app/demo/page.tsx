import { Playground } from './Playground';
import { T } from '@/components/Preferences';
import { Demo } from './Demo';
export const metadata = { title: 'Interactive Demo' };

export default function DemoPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 py-10">
      <p className="text-sm font-bold text-brand-700">
        <T>{'Interactive demo · Sample data only'}</T>
      </p>
      <h1 className="text-4xl font-extrabold">
        <T>{'Try the certificate journey'}</T>
      </h1>
      <p className="text-slate-600">
        <T>
          {
            'A temporary key in your browser signs this example. No account is required and no credential is issued.'
          }
        </T>
      </p>
      <Demo />
      <Playground />
      <a className="block font-bold text-brand-700" href="/blog">
        Read the build story →
      </a>
    </div>
  );
}
