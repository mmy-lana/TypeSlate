import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumber } from '../lib/format';
import type { PerSecondSample } from '../features/typing/types';

export interface WpmChartProps {
  samples: readonly PerSecondSample[];
}

function ChartLegend() {
  const entries = [
    { color: 'var(--color-accent)', label: 'WPM' },
    { color: 'var(--color-text-muted)', label: 'Raw WPM' },
    { color: 'var(--color-incorrect)', label: 'Errors' },
  ];
  return (
    <ul className="flex flex-wrap items-center justify-center gap-4 text-xs text-text-muted sm:justify-end">
      {entries.map((entry) => (
        <li key={entry.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-4 rounded-full" style={{ backgroundColor: entry.color }} />
          {entry.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Recharts composed chart of WPM over time: net WPM line, raw WPM line, and an
 * error Scatter marker series sharing the X axis (seconds). Reduced-motion
 * disables all chart/tooltip animation. Mobile: 220px tall, legend below;
 * desktop: 320px tall, legend top-right.
 */
export function WpmChart({ samples }: WpmChartProps) {
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const chartData = samples.map((sample) => ({
    second: sample.second,
    wpm: sample.wpm,
    rawWpm: sample.rawWpm,
    // Null on seconds with no error so the Scatter draws a dot only where an
    // error occurred; the dot sits on the WPM curve (yAxisId="wpm").
    errorPoint: (sample.errorsThisSecond ?? 0) > 0 ? sample.wpm : null,
    // Kept on every row so the tooltip "Errors" row can show the count.
    errorsThisSecond: sample.errorsThisSecond ?? 0,
  }));

  if (chartData.length < 2) {
    return (
      <section aria-label="WPM over time" className="mx-auto w-full max-w-4xl">
        <div className="flex h-[220px] items-center justify-center rounded-lg border border-surface bg-surface/40 sm:h-80">
          <p className="text-sm text-text-dim">Not enough data to render a chart yet.</p>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="WPM over time" className="mx-auto w-full max-w-4xl">
      <div className="flex flex-col">
        <div className="order-2 mt-2 sm:order-1 sm:mt-0">
          <ChartLegend />
        </div>
        <div className="order-1 h-[220px] sm:order-2 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid stroke="var(--color-surface-2)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="second"
                type="number"
                domain={[0, 'dataMax']}
                tickCount={6}
                stroke="var(--color-text-dim)"
                tick={{ fill: 'var(--color-text-dim)', fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: 'var(--color-surface-2)' }}
                tickFormatter={(value) => formatNumber(Number(value))}
              />
              <YAxis
                yAxisId="wpm"
                stroke="var(--color-text-dim)"
                tick={{ fill: 'var(--color-text-dim)', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => formatNumber(Number(value))}
              />
              <Tooltip
                cursor={{ stroke: 'var(--color-text-dim)', strokeDasharray: '3 3' }}
                isAnimationActive={!reducedMotion}
                contentStyle={{
                  backgroundColor: 'var(--color-surface)',
                  border: '1px solid var(--color-surface-2)',
                  borderRadius: 8,
                  fontSize: 12,
                }}
                labelStyle={{ color: 'var(--color-text-dim)' }}
                itemStyle={{ color: 'var(--color-text)' }}
                labelFormatter={(value) => `Second ${formatNumber(Number(value ?? 0))}`}
                formatter={(value, name, entry) => {
                  if (name === 'Errors') {
                    return [
                      formatNumber(Number(entry?.payload?.errorsThisSecond ?? 0)),
                      String(name),
                    ];
                  }
                  return [
                    formatNumber(Number(value ?? 0), { maximumFractionDigits: 1 }),
                    String(name),
                  ];
                }}
              />
              <Line
                yAxisId="wpm"
                type="monotone"
                dataKey="wpm"
                name="WPM"
                stroke="var(--color-accent)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={!reducedMotion}
              />
              <Line
                yAxisId="wpm"
                type="monotone"
                dataKey="rawWpm"
                name="Raw WPM"
                stroke="var(--color-text-muted)"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={!reducedMotion}
              />
              <Scatter
                yAxisId="wpm"
                dataKey="errorPoint"
                name="Errors"
                fill="var(--color-incorrect)"
                isAnimationActive={!reducedMotion}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}