import { useState } from 'react';
import {
  BASELINE_ECONOMICS,
  ECONOMICS_DISCLAIMER,
  ECONOMICS_PRESETS,
  OrderEconomicsInput,
  calculateOrderEconomics,
  formatINR,
} from '../utils/economics';

export function OrderEconomicsSection() {
  const [values, setValues] = useState<OrderEconomicsInput>({ ...BASELINE_ECONOMICS });
  const [activePresetId, setActivePresetId] = useState<string>('baseline-2499');
  const [showAdjust, setShowAdjust] = useState(false);

  const result = calculateOrderEconomics(values);

  const handlePreset = (presetId: string) => {
    const preset = ECONOMICS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setValues({ ...preset.values });
  };

  const handleReset = () => {
    setActivePresetId('baseline-2499');
    setValues({ ...BASELINE_ECONOMICS });
  };

  const handleFieldChange = (key: keyof OrderEconomicsInput, nextValue: number) => {
    setActivePresetId('custom');
    setValues((prev) => ({ ...prev, [key]: nextValue }));
  };

  return (
    <section
      id="economics"
      className="border-t border-black/10 bg-[#f5f4f0] py-20 lg:py-28"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid gap-12 lg:grid-cols-12 items-start">
          {/* Left editorial column */}
          <div className="lg:col-span-4 min-w-0">
            <p className="font-mono text-[11px] tracking-[0.06em] text-[#7a766f]">
              Reference sheet / Unit economics
            </p>
            <h2 className="mt-3 font-serif text-3xl font-normal leading-tight text-[#111110] sm:text-4xl">
              Indicative order breakdown
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#595651]">
              Working single-order assumptions built around the ₹2,499 flagship bottle. Replace each line once supplier quotes and live ad data arrive.
            </p>

            {/* Preset underline links */}
            <div
              role="group"
              aria-label="Order value presets"
              className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-t border-black/10 pt-5"
            >
              {ECONOMICS_PRESETS.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePreset(preset.id)}
                    aria-pressed={active}
                    className={`min-h-[34px] border-b pb-0.5 text-xs tracking-[0.02em] transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[#111110] font-medium text-[#111110]'
                        : 'border-transparent text-[#7a766f] hover:text-[#111110]'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => setShowAdjust((prev) => !prev)}
                aria-expanded={showAdjust}
                className="min-h-[40px] border border-[#111110] px-5 py-2 text-xs font-medium text-[#111110] transition-colors hover:bg-[#111110] hover:text-white whitespace-nowrap cursor-pointer"
              >
                {showAdjust ? 'Hide assumptions' : 'Adjust assumptions'}
              </button>

              {activePresetId !== 'baseline-2499' && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="border-b border-[#111110]/40 pb-0.5 text-xs text-[#595651] hover:border-[#111110] hover:text-[#111110] whitespace-nowrap cursor-pointer"
                >
                  Reset to ₹2,499
                </button>
              )}
            </div>
          </div>

          {/* Right: Crisp printed tear-sheet ledger */}
          <div className="lg:col-span-8 min-w-0 bg-white px-6 py-8 sm:px-10 sm:py-10">
            <div className="flex flex-col gap-1 border-b border-[#111110] pb-5 sm:flex-row sm:items-baseline sm:justify-between">
              <div>
                <div className="text-sm font-medium text-[#111110]">
                  Assumed customer order value
                </div>
                <div className="text-xs text-[#7a766f]">
                  Inclusive of applicable taxes
                </div>
              </div>
              <div className="font-mono text-2xl sm:text-3xl text-[#111110] tabular-nums">
                {formatINR(result.orderValue)}
              </div>
            </div>

            {showAdjust && (
              <div className="border-b border-black/10 py-5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="slider-order-value" className="text-[#595651]">
                    Adjust order value (₹499 – ₹4,999)
                  </label>
                  <span className="font-mono text-[#111110] tabular-nums">
                    {formatINR(values.orderValue)}
                  </span>
                </div>
                <input
                  id="slider-order-value"
                  type="range"
                  min={499}
                  max={4999}
                  step={50}
                  value={values.orderValue}
                  onChange={(e) => handleFieldChange('orderValue', Number(e.target.value))}
                  className="sheet-slider mt-3"
                />
              </div>
            )}

            <div className="divide-y divide-black/10">
              {result.lines.map((line) => (
                <div key={line.key} className="py-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm text-[#111110]">{line.label}</div>
                      <div className="text-xs text-[#7a766f]">{line.note}</div>
                    </div>
                    <div className="flex items-baseline gap-6 shrink-0 tabular-nums">
                      <span className="hidden sm:inline font-mono text-xs text-[#7a766f]">
                        {line.sharePercent.toFixed(1)}%
                      </span>
                      <span className="w-20 text-right font-mono text-sm text-[#111110]">
                        {formatINR(line.amount)}
                      </span>
                    </div>
                  </div>
                  {showAdjust && (
                    <div className="mt-3 max-w-sm">
                      <input
                        id={`slider-${line.key}`}
                        aria-label={line.label}
                        type="range"
                        min={0}
                        max={line.maxSlider}
                        step={line.step}
                        value={line.amount}
                        onChange={(e) =>
                          handleFieldChange(line.key, Number(e.target.value))
                        }
                        className="sheet-slider"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-black/25 pt-4">
              <div className="flex items-baseline justify-between py-1.5 text-sm text-[#111110]">
                <span>Total listed costs</span>
                <div className="flex items-baseline gap-6 tabular-nums">
                  <span className="hidden sm:inline font-mono text-xs text-[#7a766f]">
                    {result.costSharePercent.toFixed(1)}%
                  </span>
                  <span
                    data-testid="total-listed-costs"
                    className="w-20 text-right font-mono font-medium"
                  >
                    {formatINR(result.totalListedCosts)}
                  </span>
                </div>
              </div>
              <div className="flex items-baseline justify-between border-t border-black/10 pt-3 mt-2 text-base font-medium text-[#111110]">
                <span>Remaining contribution</span>
                <div className="flex items-baseline gap-6 tabular-nums">
                  <span
                    className={`hidden sm:inline font-mono text-xs ${
                      result.isNegativeContribution ? 'text-[#9b2c2c]' : 'text-[#595651]'
                    }`}
                  >
                    {result.contributionPercent.toFixed(1)}%
                  </span>
                  <span
                    data-testid="remaining-contribution"
                    className={`w-20 text-right font-mono ${
                      result.isNegativeContribution ? 'text-[#9b2c2c]' : 'text-[#111110]'
                    }`}
                  >
                    {formatINR(result.remainingContribution)}
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-7 border-t border-black/10 pt-4 text-xs leading-relaxed text-[#7a766f]">
              {ECONOMICS_DISCLAIMER}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
