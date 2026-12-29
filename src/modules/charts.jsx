import {
  ResponsiveContainer,
  BarChart as Bars,
  Bar,
  LineChart as Lines,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  PieChart as Ring,
  Pie,
} from 'recharts'
export function PieChart({ data, centerLabelComponent }) {
  return (
    <div style={{ position: 'relative', width: 190, height: 190 }}>
      <Ring width={190} height={190}>
        <Pie
          dataKey="value"
          isAnimationActive={false}
          innerRadius={55}
          outerRadius={85}
          data={data.map((x) => ({ ...x, fill: x.color }))}
          onClick={(_, i) => data[i].onPress?.()}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--dropdown-bg)',
            border: 'var(--line)',
            color: 'var(--text-color)',
          }}
          itemStyle={{ color: 'var(--text-color)' }}
        />
      </Ring>
      <div
        style={{
          position: 'absolute',
          inset: 50,
          display: 'grid',
          placeItems: 'center',
          pointerEvents: 'none',
        }}
      >
        {centerLabelComponent?.()}
      </div>
    </div>
  )
}
export function BarChart({ data, height, width }) {
  return (
    <ResponsiveContainer width={width || '100%'} height={height}>
      <Bars
        data={data.map((x) => ({ ...x, fill: x.frontColor || 'var(--blue)' }))}
      >
        <XAxis stroke="var(--muted-color)" dataKey="label" fontSize={10} />
        <YAxis stroke="var(--muted-color)" fontSize={10} />
        <Tooltip
          contentStyle={{
            background: 'var(--dropdown-bg)',
            border: 'var(--line)',
            color: 'var(--text-color)',
          }}
          itemStyle={{ color: 'var(--text-color)' }}
        />
        <Bar dataKey="value" isAnimationActive={false} onClick={(_, i) => data[i].onPress?.()} />
      </Bars>
    </ResponsiveContainer>
  )
}
export function LineChart(props) {
  const keys = Object.keys(props).filter((k) => /^data\d*$/.test(k))
  const rows = props.data.map((x, i) =>
    Object.fromEntries([
      ['label', x.label],
      ...keys.map((k) => [k, props[k][i]?.value]),
    ])
  )
  return (
    <ResponsiveContainer height={props.height} width={props.width || '100%'}>
      <Lines data={rows}>
        <XAxis stroke="var(--muted-color)" dataKey="label" fontSize={10} />
        <YAxis stroke="var(--muted-color)" fontSize={10} />
        <Tooltip
          contentStyle={{
            background: 'var(--dropdown-bg)',
            border: 'var(--line)',
            color: 'var(--text-color)',
          }}
          itemStyle={{ color: 'var(--text-color)' }}
        />
        {keys.map((k, i) => (
          <Line key={k} dataKey={k} isAnimationActive={false} stroke={props['color' + (i + 1)]} />
        ))}
      </Lines>
    </ResponsiveContainer>
  )
}
