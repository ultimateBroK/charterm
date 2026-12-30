[Packages](../../../packages/README.md) / [API Reference](../../../docs/2-architecture/tools-api.md) / **Chat Chart Adapter**

# `@/components/tool-ui/chart`

Render serializable bar or line charts inside Chat tool cards using PanelUI chart primitives.

| File | Responsibility |
| --- | --- |
| [index.tsx](index.tsx) | Public component and TypeScript type exports |
| [chart.tsx](chart.tsx) | `Chart` renderer component |
| [schema.ts](schema.ts) | Re-export of [shared Zod contract](../../../lib/tool-ui/chart/schema.ts) |
| [_adapter.tsx](_adapter.tsx) | PanelUI chart and card adapter bindings |

## Usage

```tsx
import { Chart } from "@/components/tool-ui/chart";
import { SerializableChartSchema } from "@/components/tool-ui/chart/schema";

const payload = SerializableChartSchema.parse({
  id: "session-volume",
  type: "bar",
  xKey: "hour",
  series: [{ key: "volume", label: "Volume" }],
  data: [{ hour: "09:00", volume: 42 }, { hour: "10:00", volume: null }],
});
const view = <Chart {...payload} />;
```

> [!NOTE]
> Each row requires a string/numeric `xKey` value and every declared series key. Use finite numbers for observations and `null` for gaps — empty data, duplicate keys, and missing fields fail validation. Handle parse errors before rendering saved responses and attach `onDataPointClick` client-side after parsing.

## Verify

```sh
bun run typecheck
bun run test:ui
```
