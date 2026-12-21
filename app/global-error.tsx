'use client';

// Replaces the root layout when it fails, so it brings its own document and minimal styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#101112', color: '#e8e8e8', fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
        <title>Something broke · NEXA</title>
        <main style={{ maxWidth: 420, padding: 24 }}>
          <pre style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13, color: '#f87171', whiteSpace: 'pre-wrap' }}>FATAL: the app failed to start.{'\n'}Not your fault. Not even a semicolon.</pre>
          <button type="button" onClick={() => retry()} style={{ marginTop: 16, padding: '8px 14px', borderRadius: 6, border: 0, background: '#8fd3b0', color: '#101112', fontWeight: 600, cursor: 'pointer' }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
