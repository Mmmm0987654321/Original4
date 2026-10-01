import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CHART_COLOR_PRESETS,
  DEFAULT_BOLL_COLORS,
  DEFAULT_EMA_ROWS,
  DEFAULT_INDICATOR_PREFS,
  DEFAULT_MA_ROWS,
  DEFAULT_RSI_ROWS,
  MA_BAND_SLOT_COUNT,
  MA_SOURCE_OPTIONS,
  type MaBandRow,
  type RsiBandRow,
  type WebIndicatorPrefs,
} from '../../lib/indicatorPrefs';
import { Check as CheckIcon, ChevronRight, X } from 'lucide-react';

type Section = 'main' | 'sub';
type MainId = 'ma' | 'ema' | 'boll' | 'vwap' | 'supertrend';
type SubId = 'vol' | 'macd' | 'rsi' | 'cci';
type ColorPick =
  | { kind: 'ma' | 'ema'; index: number }
  | { kind: 'vwap' }
  | { kind: 'boll'; index: number }
  | { kind: 'supertrend' }
  | { kind: 'rsi'; index: number }
  | { kind: 'cci' }
  | null;

const MAIN_ITEMS: { id: MainId; label: string }[] = [
  { id: 'ma', label: 'MA' },
  { id: 'ema', label: 'EMA' },
  { id: 'boll', label: 'BOLL' },
  { id: 'vwap', label: 'VWAP' },
  { id: 'supertrend', label: 'Supertrend' },
];

const SUB_ITEMS: { id: SubId; label: string }[] = [
  { id: 'vol', label: 'VOL' },
  { id: 'macd', label: 'MACD' },
  { id: 'rsi', label: 'RSI' },
  { id: 'cci', label: 'CCI' },
];

export function IndicatorSheet({
  open,
  prefs,
  onChange,
  onClose,
}: {
  open: boolean;
  prefs: WebIndicatorPrefs;
  onChange: (next: WebIndicatorPrefs) => void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<Section>('main');
  const [mainId, setMainId] = useState<MainId>('ma');
  const [subId, setSubId] = useState<SubId>('vol');
  const [colorPick, setColorPick] = useState<ColorPick>(null);

  useEffect(() => {
    if (!open) {
      setColorPick(null);
      return;
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;

      if (colorPick) {
        setColorPick(null);
        return;
      }

      onClose();
    };

    window.addEventListener('keydown', onKey);

    return () =>
      window.removeEventListener('keydown', onKey);
  }, [open, onClose, colorPick]);

  if (!open) return null;

  const mainOn: Record<MainId, boolean> = {
    ma: prefs.maVisible,
    ema: prefs.emaVisible,
    boll: prefs.boll,
    vwap: prefs.vwap,
    supertrend: prefs.supertrend,
  };

  const subOn: Record<SubId, boolean> = {
    vol: prefs.vol,
    macd: prefs.macd,
    rsi: prefs.rsi,
    cci: prefs.cci,
  };

  const toggleMain = (id: MainId) => {
    if (id === 'ma') {
      onChange({
        ...prefs,
        maVisible: !prefs.maVisible,
      });
    } else if (id === 'ema') {
      onChange({
        ...prefs,
        emaVisible: !prefs.emaVisible,
      });
    } else if (id === 'boll') {
      onChange({
        ...prefs,
        boll: !prefs.boll,
      });
    } else if (id === 'supertrend') {
      onChange({
        ...prefs,
        supertrend: !prefs.supertrend,
      });
    } else {
      onChange({
        ...prefs,
        vwap: !prefs.vwap,
      });
    }
  };

  const toggleSub = (id: SubId) => {
    onChange({
      ...prefs,
      [id]: !prefs[id],
    });
  };

  const colorValue = (() => {
    if (!colorPick) {
      return '#4ef2bb';
    }

    if (colorPick.kind === 'vwap') {
      return prefs.vwapColor;
    }

    if (colorPick.kind === 'supertrend') {
      return prefs.supertrendColor;
    }

    if (colorPick.kind === 'rsi') {
      const rows = prefs.rsiRows ?? DEFAULT_RSI_ROWS;
      return rows[colorPick.index]?.color ?? '#ec4899';
    }

    if (colorPick.kind === 'cci') {
      return prefs.cciColor || '#22d3ee';
    }

    if (colorPick.kind === 'boll') {
      return (
        prefs.bollColors[
          colorPick.index
        ] ?? '#4ef2bb'
      );
    }

    const rows =
      colorPick.kind === 'ema'
        ? prefs.emaRows
        : prefs.maRows;

    return (
      rows[colorPick.index]
        ?.color ?? '#4ef2bb'
    );
  })();

  const applyColor = (
    color: string,
  ) => {
    if (!colorPick) return;

    if (
      colorPick.kind ===
      'vwap'
    ) {
      onChange({
        ...prefs,
        vwapColor: color,
      });
    } else if (
      colorPick.kind ===
      'supertrend'
    ) {
      onChange({
        ...prefs,
        supertrendColor: color,
      });
    } else if (
      colorPick.kind ===
      'rsi'
    ) {
      const rows = prefs.rsiRows ?? DEFAULT_RSI_ROWS;
      onChange({
        ...prefs,
        rsiRows: rows.map((r, i) =>
          i === colorPick.index ? { ...r, color } : r
        ),
      });
    } else if (
      colorPick.kind ===
      'cci'
    ) {
      onChange({
        ...prefs,
        cciColor: color,
      });
    } else if (
      colorPick.kind ===
      'boll'
    ) {
      const next = [
        ...prefs.bollColors,
      ] as [
        string,
        string,
        string,
      ];

      next[
        colorPick.index
      ] = color;

      onChange({
        ...prefs,
        bollColors: next,
      });
    } else {
      const key =
        colorPick.kind ===
        'ema'
          ? 'emaRows'
          : 'maRows';

      const list =
        colorPick.kind ===
        'ema'
          ? prefs.emaRows
          : prefs.maRows;

      onChange({
        ...prefs,

        [key]:
          list.map(
            (
              r,
              i,
            ) =>
              i ===
              colorPick.index
                ? {
                    ...r,
                    color,
                  }
                : r,
          ),
      });
    }

    setColorPick(null);
  };

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/65 backdrop-blur-[1px] touch-none sm:bg-black/55 sm:backdrop-blur-0"
        aria-label="Close"
        onClick={() => {
          if (colorPick) {
            setColorPick(null);
            return;
          }

          onClose();
        }}
      />

      <div className="relative flex h-[92dvh] w-full max-w-none flex-col overflow-hidden rounded-t-2xl border border-b-0 border-brand-border bg-brand-bg shadow-2xl sm:h-auto sm:max-h-[min(40rem,90vh)] sm:max-w-[44rem] sm:rounded-2xl sm:border-b">
        <div className="flex h-5 shrink-0 items-center justify-center sm:hidden">
          <div className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        <div className="flex shrink-0 items-center gap-4 border-b border-brand-border px-4 pb-0 pt-0 sm:pt-0">
          {(
            [
              {
                id: 'main',
                label:
                  'Main indicator',
              },
              {
                id: 'sub',
                label:
                  'Sub-indicators',
              },
            ] as const
          ).map(
            (tab) => (
              <button
                key={
                  tab.id
                }
                type="button"
                onClick={() =>
                  setSection(
                    tab.id,
                  )
                }
                className={`relative py-3 text-[13px] font-bold ${
                  section ===
                  tab.id
                    ? 'text-brand-text'
                    : 'text-brand-sub hover:text-brand-text'
                }`}
              >
                {
                  tab.label
                }

                {section ===
                tab.id ? (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-accent" />
                ) : null}
              </button>
            ),
          )}

          <button
            type="button"
            className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-brand-overlay-normal"
            aria-label="Close"
            onClick={
              onClose
            }
          >
            <X
              size={
                16
              }
            />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <div className="flex w-full shrink-0 overflow-x-auto border-b border-brand-border px-2 py-2 sm:block sm:w-[8.5rem] sm:overflow-y-auto sm:border-b-0 sm:border-r sm:px-0">
            {section ===
            'main'
              ? MAIN_ITEMS.map(
                  (
                    item,
                  ) => (
                    <NavRow
                      key={
                        item.id
                      }
                      label={
                        item.label
                      }
                      on={
                        mainOn[
                          item
                            .id
                        ]
                      }
                      active={
                        mainId ===
                        item.id
                      }
                      onSelect={() =>
                        setMainId(
                          item.id,
                        )
                      }
                      onToggle={() =>
                        toggleMain(
                          item.id,
                        )
                      }
                    />
                  ),
                )
              : SUB_ITEMS.map(
                  (
                    item,
                  ) => (
                    <NavRow
                      key={
                        item.id
                      }
                      label={
                        item.label
                      }
                      on={
                        subOn[
                          item
                            .id
                        ]
                      }
                      active={
                        subId ===
                        item.id
                      }
                      onSelect={() =>
                        setSubId(
                          item.id,
                        )
                      }
                      onToggle={() =>
                        toggleSub(
                          item.id,
                        )
                      }
                    />
                  ),
                )}
          </div>

          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
            {section ===
            'main' ? (
              mainId ===
                'ma' ||
              mainId ===
                'ema' ? (
                <AverageEditor
                  kind={
                    mainId
                  }
                  prefs={
                    prefs
                  }
                  onChange={
                    onChange
                  }
                  onClose={
                    onClose
                  }
                  onPickColor={(
                    index,
                  ) =>
                    setColorPick(
                      {
                        kind:
                          mainId,
                        index,
                      },
                    )
                  }
                />
              ) : mainId ===
                'boll' ? (
                <BollEditor
                  prefs={
                    prefs
                  }
                  onChange={
                    onChange
                  }
                  onClose={
                    onClose
                  }
                  onPickColor={(
                    index,
                  ) =>
                    setColorPick(
                      {
                        kind:
                          'boll',
                        index,
                      },
                    )
                  }
                />
              ) : mainId === 'vwap' ? (
                <VwapEditor
                  prefs={
                    prefs
                  }
                  onChange={
                    onChange
                  }
                  onClose={
                    onClose
                  }
                  onPickColor={() =>
                    setColorPick(
                      {
                        kind:
                          'vwap',
                      },
                    )
                  }
                />
              ) : (
                <SupertrendEditor
                  prefs={
                    prefs
                  }
                  onChange={
                    onChange
                  }
                  onClose={
                    onClose
                  }
                  onPickColor={() =>
                    setColorPick(
                      {
                        kind:
                          'supertrend',
                      },
                    )
                  }
                />
              )
            ) : subId ===
              'vol' ? (
              <SimpleEditor
                title="Volume"
                hint="Histogram under the candles"
                on={
                  prefs.vol
                }
                onToggle={() =>
                  onChange({
                    ...prefs,
                    vol:
                      !prefs.vol,
                  })
                }
                onClose={
                  onClose
                }
              />
            ) : subId ===
              'macd' ? (
              <MacdEditor
                prefs={
                  prefs
                }
                onChange={
                  onChange
                }
                onClose={
                  onClose
                }
              />
            ) : subId ===
              'rsi' ? (
              <RsiEditor
                prefs={
                  prefs
                }
                onChange={
                  onChange
                }
                onClose={
                  onClose
                }
                onPickColor={(
                  index,
                ) =>
                  setColorPick(
                    {
                      kind:
                        'rsi',
                      index,
                    },
                  )
                }
              />
            ) : (
              <CciEditor
                prefs={
                  prefs
                }
                onChange={
                  onChange
                }
                onClose={
                  onClose
                }
                onPickColor={() =>
                  setColorPick(
                    {
                      kind:
                        'cci',
                    },
                  )
                }
              />
            )}
          </div>
        </div>

        {colorPick ? (
          <ColorPicker
            value={
              colorValue
            }
            onPick={
              applyColor
            }
            onClose={() =>
              setColorPick(
                null,
              )
            }
          />
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

function NavRow({
  label,
  on,
  active,
  onSelect,
  onToggle,
}: {
  label: string;
  on: boolean;
  active: boolean;
  onSelect: () => void;
  onToggle: () => void;
}) {
  return (
    <div
      className={`flex min-w-[7rem] shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 sm:min-w-0 sm:rounded-none ${
        active
          ? 'bg-brand-overlay-normal'
          : 'hover:bg-brand-overlay-subtle'
      }`}
    >
      <Check
        on={on}
        onClick={
          onToggle
        }
      />

      <button
        type="button"
        onClick={
          onSelect
        }
        className="flex min-w-0 flex-1 items-center justify-between text-left"
      >
        <span
          className={`truncate text-[12px] font-semibold ${
            active ||
            on
              ? 'text-brand-text'
              : 'text-brand-sub'
          }`}
        >
          {label}
        </span>

        <ChevronRight
          size={12}
          className="text-brand-sub"
        />
      </button>
    </div>
  );
}

function AverageEditor({
  kind,
  prefs,
  onChange,
  onClose,
  onPickColor,
}: {
  kind:
    | 'ma'
    | 'ema';
  prefs: WebIndicatorPrefs;
  onChange: (
    next: WebIndicatorPrefs,
  ) => void;
  onClose: () => void;
  onPickColor: (
    index: number,
  ) => void;
}) {
  const rows =
    (
      kind ===
      'ema'
        ? prefs.emaRows
        : prefs.maRows
    ).slice(
      0,
      MA_BAND_SLOT_COUNT,
    );

  const rowKey =
    kind === 'ema'
      ? 'emaRows'
      : 'maRows';

  const visible =
    kind === 'ema'
      ? prefs.emaVisible
      : prefs.maVisible;

  const patchRow = (
    index: number,
    patch:
      Partial<MaBandRow>,
  ) => {
    onChange({
      ...prefs,

      [rowKey]:
        rows.map(
          (
            r,
            i,
          ) =>
            i ===
            index
              ? {
                  ...r,
                  ...patch,
                }
              : r,
        ),
    });
  };

  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        {kind ===
        'ema'
          ? 'EMA — Exponential MA'
          : 'MA — Moving Average'}
      </h3>

      <div className="mb-2 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={
            visible
          }
          onClick={() =>
            onChange({
              ...prefs,

              ...(kind ===
              'ema'
                ? {
                    emaVisible:
                      !prefs.emaVisible,
                  }
                : {
                    maVisible:
                      !prefs.maVisible,
                  }),
            })
          }
        />
      </div>

      <div className="divide-y divide-brand-border">
        {rows.map(
          (
            row,
            index,
          ) => (
            <div
              key={`${kind}-${index}`}
              className="flex items-center gap-2 py-2"
            >
              <Check
                on={
                  row.enabled
                }
                onClick={() =>
                  patchRow(
                    index,
                    {
                      enabled:
                        !row.enabled,
                    },
                  )
                }
              />

              <span className="w-11 shrink-0 text-[11px] font-bold text-brand-muted">
                {kind ===
                'ema'
                  ? `EMA${index + 1}`
                  : `MA${index + 1}`}
              </span>

              <input
                inputMode="numeric"
                maxLength={
                  3
                }
                value={
                  row.period ===
                  0
                    ? ''
                    : String(
                        row.period,
                      )
                }
                onChange={(
                  e,
                ) => {
                  const cleaned =
                    e.target.value.replace(
                      /[^0-9]/g,
                      '',
                    );

                  patchRow(
                    index,
                    {
                      period:
                        cleaned ===
                        ''
                          ? 0
                          : Number(
                              cleaned,
                            ),
                    },
                  );
                }}
                className="h-8 w-14 rounded-md border border-brand-border bg-brand-overlay-normal px-1.5 text-center text-[12px] font-semibold text-brand-text outline-none focus:border-accent"
              />

              <select
                value={
                  row.source
                }
                onChange={(
                  e,
                ) =>
                  patchRow(
                    index,
                    {
                      source:
                        e.target
                          .value as MaBandRow['source'],
                    },
                  )
                }
                className="h-8 min-w-0 flex-1 rounded-md border border-brand-border bg-brand-overlay-normal px-1.5 text-[11px] font-semibold text-brand-text outline-none focus:border-accent"
              >
                {MA_SOURCE_OPTIONS.map(
                  (
                    opt,
                  ) => (
                    <option
                      key={
                        opt.id
                      }
                      value={
                        opt.id
                      }
                    >
                      {
                        opt.label
                      }
                    </option>
                  ),
                )}
              </select>

              <button
                type="button"
                title="Line color"
                onClick={() =>
                  onPickColor(
                    index,
                  )
                }
                className="h-7 w-7 shrink-0 rounded-md border-2"
                style={{
                  borderColor:
                    row.color,
                  background:
                    row.color,
                }}
              />
            </div>
          ),
        )}
      </div>

      <Footer
        onReset={() => {
          const defaults =
            kind ===
            'ema'
              ? DEFAULT_EMA_ROWS
              : DEFAULT_MA_ROWS;

          onChange({
            ...prefs,

            [rowKey]:
              defaults.map(
                (
                  r,
                ) => ({
                  ...r,
                }),
              ),
          });
        }}
        onDone={
          onClose
        }
      />
    </div>
  );
}

function BollEditor({
  prefs,
  onChange,
  onClose,
  onPickColor,
}: {
  prefs: WebIndicatorPrefs;
  onChange: (
    next: WebIndicatorPrefs,
  ) => void;
  onClose: () => void;
  onPickColor: (
    index: number,
  ) => void;
}) {
  const bands: {
    label: string;
    index: number;
  }[] = [
    {
      label: 'UP',
      index: 0,
    },
    {
      label:
        'MID',
      index: 1,
    },
    {
      label: 'DN',
      index: 2,
    },
  ];

  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        BOLL — Bollinger Bands
      </h3>

      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={
            prefs.boll
          }
          onClick={() =>
            onChange({
              ...prefs,
              boll:
                !prefs.boll,
            })
          }
        />
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Parameters
      </p>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <NumField
          label="Length"
          value={
            prefs.bollLength
          }
          onChange={(
            n,
          ) =>
            onChange({
              ...prefs,
              bollLength:
                n,
            })
          }
        />

        <label className="block">
          <span className="mb-1 block text-[11px] text-brand-sub">
            Multiplier
          </span>

          <input
            inputMode="decimal"
            value={String(
              prefs.bollMult,
            )}
            onChange={(
              e,
            ) => {
              const n =
                Number(
                  e.target
                    .value,
                );

              onChange({
                ...prefs,

                bollMult:
                  Number.isFinite(
                    n,
                  )
                    ? n
                    : prefs.bollMult,
              });
            }}
            className="h-8 w-full rounded-md border border-brand-border bg-brand-overlay-normal px-2 text-[12px] font-semibold outline-none focus:border-accent"
          />
        </label>
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Display
      </p>

      <div className="divide-y divide-brand-border">
        {bands.map(
          (
            b,
          ) => (
            <div
              key={
                b.label
              }
              className="flex items-center justify-between py-2"
            >
              <span className="text-[12px] font-semibold">
                {
                  b.label
                }
              </span>

              <button
                type="button"
                className="h-7 w-7 rounded-md border-2"
                style={{
                  borderColor:
                    prefs.bollColors[
                      b.index
                    ],

                  background:
                    prefs.bollColors[
                      b.index
                    ],
                }}
                onClick={() =>
                  onPickColor(
                    b.index,
                  )
                }
              />
            </div>
          ),
        )}
      </div>

      <Footer
        onReset={() =>
          onChange({
            ...prefs,
            bollLength:
              20,
            bollMult:
              2,
            bollColors:
              DEFAULT_BOLL_COLORS,
          })
        }
        onDone={
          onClose
        }
      />
    </div>
  );
}

function VwapEditor({
  prefs,
  onChange,
  onClose,
  onPickColor,
}: {
  prefs: WebIndicatorPrefs;
  onChange: (
    next: WebIndicatorPrefs,
  ) => void;
  onClose: () => void;
  onPickColor:
    () => void;
}) {
  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        VWAP
      </h3>

      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={
            prefs.vwap
          }
          onClick={() =>
            onChange({
              ...prefs,
              vwap:
                !prefs.vwap,
            })
          }
        />
      </div>

      <div className="flex items-end gap-3">
        <NumField
          label="Length"
          value={
            prefs.vwapLength
          }
          onChange={(
            n,
          ) =>
            onChange({
              ...prefs,
              vwapLength:
                n,
            })
          }
        />

        <button
          type="button"
          title="Line color"
          onClick={
            onPickColor
          }
          className="mb-0 h-8 w-8 rounded-md border-2"
          style={{
            borderColor:
              prefs.vwapColor,
            background:
              prefs.vwapColor,
          }}
        />
      </div>

      <p className="mb-1.5 mt-4 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Line width
      </p>

      <div className="flex gap-1">
        {(
          [
            1,
            2,
            3,
            4,
          ] as const
        ).map(
          (
            w,
          ) => (
            <button
              key={
                w
              }
              type="button"
              onClick={() =>
                onChange({
                  ...prefs,
                  vwapLineWidth:
                    w,
                })
              }
              className={`h-8 min-w-8 rounded-md px-2.5 text-[12px] font-bold ${
                (
                  prefs.vwapLineWidth ||
                  2
                ) ===
                w
                  ? 'bg-accent/10 text-accent'
                  : 'bg-brand-overlay-normal text-brand-sub hover:text-brand-text'
              }`}
            >
              {w}
            </button>
          ),
        )}
      </div>

      <Footer
        onReset={() =>
          onChange({
            ...prefs,
            vwapLength:
              14,
            vwapColor:
              DEFAULT_INDICATOR_PREFS.vwapColor,
            vwapLineWidth:
              2,
          })
        }
        onDone={
          onClose
        }
      />
    </div>
  );
}

function SupertrendEditor({
  prefs,
  onChange,
  onClose,
  onPickColor,
}: {
  prefs: WebIndicatorPrefs;
  onChange: (
    next: WebIndicatorPrefs,
  ) => void;
  onClose: () => void;
  onPickColor: () => void;
}) {
  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        Supertrend
      </h3>

      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={
            prefs.supertrend
          }
          onClick={() =>
            onChange({
              ...prefs,
              supertrend:
                !prefs.supertrend,
            })
          }
        />
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Parameters
      </p>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <NumField
          label="ATR Period"
          value={
            prefs.supertrendPeriod
          }
          onChange={(
            n,
          ) => {
            const period =
              Number.isFinite(
                n,
              )
                ? Math.max(
                    1,
                    Math.min(
                      500,
                      Math.round(
                        n,
                      ),
                    ),
                  )
                : 10;
            onChange({
              ...prefs,
              supertrendPeriod:
                period,
            });
          }}
        />

        <label className="block">
          <span className="mb-1 block text-[11px] text-brand-sub">
            Multiplier
          </span>

          <input
            inputMode="decimal"
            value={String(
              prefs.supertrendMultiplier,
            )}
            onChange={(
              e,
            ) => {
              const n =
                Number(
                  e.target
                    .value,
                );

              onChange({
                ...prefs,

                supertrendMultiplier:
                  Number.isFinite(
                    n,
                  )
                    ? Math.max(
                        0.1,
                        Math.min(
                          50,
                          n,
                        ),
                      )
                    : prefs.supertrendMultiplier,
              });
            }}
            className="h-8 w-full rounded-md border border-brand-border bg-brand-overlay-normal px-2 text-[12px] font-semibold outline-none focus:border-accent"
          />
        </label>
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Line Color
      </p>

      <div className="mb-4 flex items-center justify-between py-1">
        <span className="text-[12px] font-semibold">
          Color
        </span>

        <button
          type="button"
          title="Line color"
          onClick={
            onPickColor
          }
          className="h-7 w-7 rounded-md border-2"
          style={{
            borderColor:
              prefs.supertrendColor,
            background:
              prefs.supertrendColor,
          }}
        />
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Line width
      </p>

      <div className="flex gap-1">
        {(
          [
            1,
            2,
            3,
            4,
          ] as const
        ).map(
          (
            w,
          ) => (
            <button
              key={
                w
              }
              type="button"
              onClick={() =>
                onChange({
                  ...prefs,
                  supertrendLineWidth:
                    w,
                })
              }
              className={`h-8 min-w-8 rounded-md px-2.5 text-[12px] font-bold ${
                (
                  prefs.supertrendLineWidth ||
                  1
                ) ===
                w
                  ? 'bg-accent/10 text-accent'
                  : 'bg-brand-overlay-normal text-brand-sub hover:text-brand-text'
              }`}
            >
              {w}
            </button>
          ),
        )}
      </div>

      <Footer
        onReset={() =>
          onChange({
            ...prefs,
            supertrendPeriod: 10,
            supertrendMultiplier: 3,
            supertrendColor:
              '#fb7185',
            supertrendLineWidth: 1,
          })
        }
        onDone={
          onClose
        }
      />
    </div>
  );
}

function MacdEditor({
  prefs,
  onChange,
  onClose,
}: {
  prefs: WebIndicatorPrefs;
  onChange: (
    next: WebIndicatorPrefs,
  ) => void;
  onClose: () => void;
}) {
  const setParam = (
    i:
      | 0
      | 1
      | 2,
    n: number,
  ) => {
    const next = [
      ...prefs.macdParams,
    ] as [
      number,
      number,
      number,
    ];

    next[i] = n;

    onChange({
      ...prefs,
      macdParams:
        next,
    });
  };

  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        MACD
      </h3>

      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={
            prefs.macd
          }
          onClick={() =>
            onChange({
              ...prefs,
              macd:
                !prefs.macd,
            })
          }
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <NumField
          label="Fast"
          value={
            prefs.macdParams[0]
          }
          onChange={(
            n,
          ) =>
            setParam(
              0,
              n,
            )
          }
        />

        <NumField
          label="Slow"
          value={
            prefs.macdParams[1]
          }
          onChange={(
            n,
          ) =>
            setParam(
              1,
              n,
            )
          }
        />

        <NumField
          label="Signal"
          value={
            prefs.macdParams[2]
          }
          onChange={(
            n,
          ) =>
            setParam(
              2,
              n,
            )
          }
        />
      </div>

      <Footer
        onReset={() =>
          onChange({
            ...prefs,
            macdParams: [
              12,
              26,
              9,
            ],
          })
        }
        onDone={
          onClose
        }
      />
    </div>
  );
}

function RsiEditor({
  prefs,
  onChange,
  onClose,
  onPickColor,
}: {
  prefs: WebIndicatorPrefs;
  onChange: (
    next: WebIndicatorPrefs,
  ) => void;
  onClose: () => void;
  onPickColor: (
    index: number,
  ) => void;
}) {
  const rows =
    prefs.rsiRows ??
    DEFAULT_RSI_ROWS;

  const updateRow = (
    index: number,
    patch: Partial<RsiBandRow>,
  ) => {
    const nextRows =
      rows.map((r, i) =>
        i === index
          ? {
              ...r,
              ...patch,
            }
          : r,
      );
    const firstEnabled =
      nextRows.find(
        (r) => r.enabled,
      );
    onChange({
      ...prefs,
      rsiRows: nextRows,
      rsiPeriod: firstEnabled
        ? firstEnabled.period
        : prefs.rsiPeriod,
    });
  };

  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        RSI
      </h3>

      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={
            prefs.rsi
          }
          onClick={() =>
            onChange({
              ...prefs,
              rsi:
                !prefs.rsi,
            })
          }
        />
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Parameters
      </p>

      <div className="divide-y divide-brand-border">
        {rows.map(
          (
            row,
            i,
          ) => (
            <div
              key={i}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
            >
              <div className="flex items-center gap-2">
                <Check
                  on={
                    row.enabled
                  }
                  onClick={() =>
                    updateRow(
                      i,
                      {
                        enabled:
                          !row.enabled,
                      },
                    )
                  }
                />
                <span className="text-[12px] font-semibold">
                  RSI {i + 1}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-[11px] text-brand-sub">
                  <span>
                    Period
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={
                      row.period
                    }
                    onChange={(
                      e,
                    ) => {
                      const n =
                        Math.max(
                          1,
                          Math.min(
                            500,
                            Math.round(
                              Number(
                                e
                                  .target
                                  .value,
                              ),
                            ) ||
                              1,
                          ),
                        );
                      updateRow(
                        i,
                        {
                          period:
                            n,
                        },
                      );
                    }}
                    className="h-8 w-16 rounded-md border border-brand-border bg-brand-overlay-normal px-2 text-[12px] font-semibold text-brand-text outline-none focus:border-accent"
                  />
                </label>

                <button
                  type="button"
                  title="Line color"
                  onClick={() =>
                    onPickColor(
                      i,
                    )
                  }
                  className="h-7 w-7 rounded-md border-2"
                  style={{
                    borderColor:
                      row.color,
                    background:
                      row.color,
                  }}
                />

                <div className="flex gap-0.5">
                  {(
                    [
                      1,
                      2,
                      3,
                      4,
                    ] as const
                  ).map(
                    (
                      w,
                    ) => (
                      <button
                        key={
                          w
                        }
                        type="button"
                        onClick={() =>
                          updateRow(
                            i,
                            {
                              lineWidth:
                                w,
                            },
                          )
                        }
                        className={`h-7 w-6 rounded text-[11px] font-bold ${
                          (
                            row.lineWidth ||
                            1
                          ) ===
                          w
                            ? 'bg-accent/10 text-accent'
                            : 'bg-brand-overlay-normal text-brand-sub hover:text-brand-text'
                        }`}
                      >
                        {w}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>
          ),
        )}
      </div>

      <Footer
        onReset={() =>
          onChange({
            ...prefs,
            rsiRows:
              DEFAULT_RSI_ROWS.map(
                (
                  r,
                ) => ({
                  ...r,
                }),
              ),
            rsiPeriod:
              DEFAULT_RSI_ROWS[0]
                .period,
          })
        }
        onDone={
          onClose
        }
      />
    </div>
  );
}

function CciEditor({
  prefs,
  onChange,
  onClose,
  onPickColor,
}: {
  prefs: WebIndicatorPrefs;
  onChange: (
    next: WebIndicatorPrefs,
  ) => void;
  onClose: () => void;
  onPickColor: () => void;
}) {
  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        CCI
      </h3>

      <p className="mb-4 text-[12px] text-brand-sub">
        Commodity Channel Index (20)
      </p>

      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={
            prefs.cci
          }
          onClick={() =>
            onChange({
              ...prefs,
              cci:
                !prefs.cci,
            })
          }
        />
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Line Color
      </p>

      <div className="mb-4 flex items-center justify-between py-1">
        <span className="text-[12px] font-semibold">
          Color
        </span>

        <button
          type="button"
          title="Line color"
          onClick={
            onPickColor
          }
          className="h-7 w-7 rounded-md border-2"
          style={{
            borderColor:
              prefs.cciColor ||
              '#22d3ee',
            background:
              prefs.cciColor ||
              '#22d3ee',
          }}
        />
      </div>

      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-sub">
        Line width
      </p>

      <div className="flex gap-1">
        {(
          [
            1,
            2,
            3,
            4,
          ] as const
        ).map(
          (
            w,
          ) => (
            <button
              key={
                w
              }
              type="button"
              onClick={() =>
                onChange({
                  ...prefs,
                  cciLineWidth:
                    w,
                })
              }
              className={`h-8 min-w-8 rounded-md px-2.5 text-[12px] font-bold ${
                (
                  prefs.cciLineWidth ||
                  1
                ) ===
                w
                  ? 'bg-accent/10 text-accent'
                  : 'bg-brand-overlay-normal text-brand-sub hover:text-brand-text'
              }`}
            >
              {w}
            </button>
          ),
        )}
      </div>

      <Footer
        onReset={() =>
          onChange({
            ...prefs,
            cciColor:
              '#22d3ee',
            cciLineWidth: 1,
          })
        }
        onDone={
          onClose
        }
      />
    </div>
  );
}

function SimpleEditor({
  title,
  hint,
  on,
  onToggle,
  onClose,
}: {
  title: string;
  hint: string;
  on: boolean;
  onToggle:
    () => void;
  onClose: () => void;
}) {
  return (
    <div>
      <h3 className="mb-3 text-[14px] font-bold">
        {title}
      </h3>

      <p className="mb-4 text-[12px] text-brand-sub">
        {hint}
      </p>

      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold">
          Show on chart
        </span>

        <Check
          on={on}
          onClick={
            onToggle
          }
        />
      </div>

      <Footer
        onReset={
          onToggle
        }
        onDone={
          onClose
        }
        hideReset
      />
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (
    n: number,
  ) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] text-brand-sub">
        {label}
      </span>

      <input
        inputMode="numeric"
        maxLength={
          3
        }
        value={
          value ===
          0
            ? ''
            : String(
                value,
              )
        }
        onChange={(
          e,
        ) => {
          const cleaned =
            e.target.value.replace(
              /[^0-9]/g,
              '',
            );

          onChange(
            cleaned ===
            ''
              ? 0
              : Number(
                  cleaned,
                ),
          );
        }}
        className="h-8 w-full rounded-md border border-brand-border bg-brand-overlay-normal px-2 text-[12px] font-semibold outline-none focus:border-accent"
      />
    </label>
  );
}

function Footer({
  onReset,
  onDone,
  hideReset,
}: {
  onReset: () => void;
  onDone: () => void;
  hideReset?: boolean;
}) {
  return (
    <div className="mt-5 flex items-center justify-end gap-2">
      {hideReset ? null : (
        <button
          type="button"
          onClick={
            onReset
          }
          className="rounded-lg border border-brand-border px-4 py-1.5 text-[12px] font-semibold text-brand-sub hover:bg-brand-overlay-active hover:text-brand-text"
        >
          Reset
        </button>
      )}

      <button
        type="button"
        onClick={
          onDone
        }
        className="rounded-lg bg-accent px-5 py-1.5 text-[12px] font-bold text-[#0a0a0a]"
      >
        Done
      </button>
    </div>
  );
}

function Check({
  on,
  onClick,
}: {
  on: boolean;
  onClick:
    () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={
        on
      }
      onClick={(
        e,
      ) => {
        e.stopPropagation();

        onClick();
      }}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border ${
        on
          ? 'border-accent bg-accent text-[#0a0a0a]'
          : 'border-brand-border bg-transparent text-transparent'
      }`}
    >
      <CheckIcon
        size={
          11
        }
      />
    </button>
  );
}

function ColorPicker({
  value,
  onPick,
  onClose,
}: {
  value: string;
  onPick: (
    color: string,
  ) => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/40 p-3 sm:items-center">
      <button
        type="button"
        className="absolute inset-0"
        aria-label="Close color picker"
        onClick={
          onClose
        }
      />

      <div className="relative w-full max-w-sm rounded-xl border border-brand-border bg-brand-bg p-3 shadow-lg">
        <p className="mb-2 text-[13px] font-bold">
          Line color
        </p>

        <div className="grid grid-cols-7 gap-2">
          {CHART_COLOR_PRESETS.map(
            (
              c,
            ) => (
              <button
                key={
                  c
                }
                type="button"
                onClick={() =>
                  onPick(
                    c,
                  )
                }
                className="h-7 w-7 rounded-full border border-white/20"
                style={{
                  background:
                    c,

                  boxShadow:
                    value.toLowerCase() ===
                    c.toLowerCase()
                      ? '0 0 0 2px #4ef2bb'
                      : undefined,
                }}
              />
            ),
          )}
        </div>
      </div>
    </div>
  );
}
