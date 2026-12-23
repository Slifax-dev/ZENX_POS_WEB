import { useState } from 'react';
import { StyleSheet, Text, View } from '../native';
import { BarChart, LineChart, PieChart } from '../charts'
import { Icon } from '../browser'
import { Fonts } from '../browser'
import { money, PAYMENT_MODES, STATUS } from './api';
import { C } from './ui';

// ₹1,234 -> ₹1.2K, ₹12,34,567 -> ₹12.3L, ₹1.2Cr: short labels for axes and bars.
export const shortMoney = value => {
  const n = Math.abs(Number(value || 0));
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1).replace(/\.0$/, '')}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return `₹${Math.round(n)}`;
};

const STATUS_COLOR = {
  draft: '#98A2B3', pending_approval: '#F79009', approved: '#2E90FA', partially_received: '#7A5AF8',
  received: '#12B76A', closed: '#475467', cancelled: '#F04438',
}

export function ChartCard({ title, subtitle, icon, children, style }) {
  return (
    <View style={[s.card, style]}>
      <View style={s.head}>
        {icon ? <View style={s.iconWrap}><Icon name={icon} size={18} color={C.primary} /></View> : null}
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{title}</Text>
          {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

function EmptyChart({ icon, text }) {
  return (
    <View style={s.empty}>
      <Icon name={icon} size={34} color="#D0D5DD" />
      <Text style={s.emptyText}>{text}</Text>
    </View>
  );
}

function Legend({ items }) {
  return (
    <View style={{ flex: 1, gap: 10, justifyContent: 'center' }}>
      {items.map(item => (
        <View key={item.label} style={s.legendRow}>
          <View style={[s.dot, { backgroundColor: item.color }]} />
          <Text style={s.legendLabel} numberOfLines={1}>{item.label}</Text>
          <Text style={s.legendValue}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

// Donut of purchase orders by status, with the total in the middle.
export function PoStatusDonut({ data }) {
  const rows = (data || []).filter(row => row.count > 0);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const [focus, setFocus] = useState(-1);
  if (!total) return <EmptyChart icon="chart-donut" text="No purchase orders yet." />;
  const pie = rows.map((row, index) => ({ value: row.count, color: STATUS_COLOR[row.status] || 'var(--module-link)', focused: index === focus, onPress: () => setFocus(current => (current === index ? -1 : index)) }));
  const centre = focus >= 0 ? rows[focus] : null;
  return (
    <View style={s.donutRow}>
      <PieChart donut radius={86} innerRadius={56} data={pie} innerCircleColor="#FFFFFF" focusOnPress sectionAutoFocus isAnimated
        centerLabelComponent={() => (
          <View style={{ alignItems: 'center' }}>
            <Text style={s.centreValue}>{centre ? centre.count : total}</Text>
            <Text style={s.centreLabel} numberOfLines={1}>{centre ? STATUS[centre.status]?.label || centre.status : 'POs'}</Text>
          </View>
        )} />
      <Legend items={rows.map(row => ({ label: STATUS[row.status]?.label || row.status, color: STATUS_COLOR[row.status] || 'var(--module-link)', value: `${row.count} · ${shortMoney(row.amount)}` }))} />
    </View>
  );
}

// Monthly bars: ordered (and invoiced, when shown) for the last six months.
export function MonthlyBars({ data, showInvoiced }) {
  const rows = data || [];
  const max = Math.max(...rows.flatMap(row => [row.ordered, showInvoiced ? row.invoiced : 0]), 0);
  const [width, setWidth] = useState(0);
  if (!max) return <EmptyChart icon="chart-bar" text="No purchase orders in the last six months." />;
  const groups = showInvoiced ? 2 : 1;
  const slot = width ? Math.max((width - 70) / rows.length, 40) : 60;
  const barWidth = Math.min(groups === 2 ? slot / 3.2 : slot / 2, 34);
  const bars = rows.flatMap(row => {
    const ordered = { value: row.ordered, frontColor: '#264B79', gradientColor: 'var(--module-link)', showGradient: true, label: row.month, labelWidth: barWidth * groups + 8, spacing: groups === 2 ? 4 : slot - barWidth, topLabelComponent: () => <Text style={s.barTop}>{row.ordered ? shortMoney(row.ordered) : ''}</Text> };
    if (!showInvoiced) return [ordered];
    return [ordered, { value: row.invoiced, frontColor: '#12B76A', gradientColor: 'var(--module-success)', showGradient: true, spacing: slot - barWidth * 2 - 4, topLabelComponent: () => <Text style={s.barTop}>{row.invoiced ? shortMoney(row.invoiced) : ''}</Text> }];
  });
  const step = Math.ceil(max / 4 / 1000) * 1000 || Math.ceil(max / 4);
  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {showInvoiced ? (
        <View style={s.keyRow}>
          <View style={s.key}><View style={[s.dot, { backgroundColor: 'var(--blue)' }]} /><Text style={s.keyLabel}>Ordered</Text></View>
          <View style={s.key}><View style={[s.dot, { backgroundColor: 'var(--module-success-fill)' }]} /><Text style={s.keyLabel}>Invoiced</Text></View>
        </View>
      ) : null}
      {width ? (
        <BarChart data={bars} height={190} barWidth={barWidth} initialSpacing={16} endSpacing={8} roundedTop barBorderTopLeftRadius={6} barBorderTopRightRadius={6}
          maxValue={step * 4} noOfSections={4} stepValue={step} yAxisThickness={0} xAxisThickness={1} xAxisColor='var(--muted-color)' rulesColor='var(--muted-color)' rulesType="solid"
          yAxisTextStyle={s.axis} xAxisLabelTextStyle={s.axis} formatYLabel={label => shortMoney(Number(label))} yAxisLabelWidth={48} isAnimated animationDuration={700}
          width={width - 70} disableScroll />
      ) : null}
    </View>
  );
}

// Horizontal bars: top suppliers by order value.
export function SupplierBars({ data }) {
  const rows = data || [];
  const max = Math.max(...rows.map(row => row.amount), 0);
  if (!max) return <EmptyChart icon="account-group-outline" text="No orders in the last 90 days." />;
  const colors = ['#264B79', '#3D6AA8', '#5B8BCB', '#84AEE0', '#B2CEF0'];
  return (
    <View style={{ gap: 14, paddingTop: 4 }}>
      {rows.map((row, index) => (
        <View key={String(row.supplierId)} style={{ gap: 6 }}>
          <View style={s.legendRow}>
            <Text style={[s.legendLabel, { fontFamily: Fonts.FigtreeSemiBold }]} numberOfLines={1}>{index + 1}. {row.name}</Text>
            <Text style={s.legendValue}>{money(row.amount)} · {row.orders} PO{row.orders === 1 ? '' : 's'}</Text>
          </View>
          <View style={s.track}><View style={[s.fill, { width: `${Math.max((row.amount / max) * 100, 3)}%`, backgroundColor: colors[index] || colors[4] }]} /></View>
        </View>
      ))}
    </View>
  );
}

// Donut of products with reorder settings: below minimum / healthy / above maximum.
export function StockHealthDonut({ data }) {
  const health = data || { below: 0, healthy: 0, over: 0 };
  const items = [
    { key: 'below', label: 'Below minimum', value: health.below, color: '#F04438' },
    { key: 'healthy', label: 'Healthy', value: health.healthy, color: '#12B76A' },
    { key: 'over', label: 'Above maximum', value: health.over, color: '#F79009' },
  ];
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (!total) return <EmptyChart icon="package-variant" text="Set minimum and maximum stock to see stock health." />;
  const healthyShare = Math.round((health.healthy / total) * 100);
  return (
    <View style={s.donutRow}>
      <PieChart donut radius={86} innerRadius={56} data={items.filter(item => item.value > 0).map(item => ({ value: item.value, color: item.color }))} innerCircleColor="#FFFFFF" isAnimated
        centerLabelComponent={() => (
          <View style={{ alignItems: 'center' }}>
            <Text style={[s.centreValue, { color: healthyShare >= 70 ? '#067647' : healthyShare >= 40 ? '#B54708' : '#B42318' }]}>{healthyShare}%</Text>
            <Text style={s.centreLabel}>healthy</Text>
          </View>
        )} />
      <Legend items={items.map(item => ({ label: item.label, color: item.color, value: `${item.value} product${item.value === 1 ? '' : 's'}` }))} />
    </View>
  );
}

// ---------------------------------------------------------------- analytics

export const PALETTE = ['#264B79', '#2E90FA', '#12B76A', '#F79009', '#7A5AF8', '#EE46BC', '#98A2B3'];
const percentOf = (value, total) => (total ? Math.round((value / total) * 100) : 0);
// A round axis step: 1, 2, 2.5 or 5 times a power of ten.
const niceStep = raw => {
  if (raw <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map(n => n * power).find(n => n >= raw);
};

// Pie (or donut) of shares with percentages; the legend sits beside it, or below when narrow.
export function SharePie({ data, donut, empty, emptyIcon = 'chart-pie', centre, below, format = shortMoney, radius = 86 }) {
  const rows = (data || []).filter(row => row.value > 0);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const [focus, setFocus] = useState(-1);
  if (!total) return <EmptyChart icon={emptyIcon} text={empty} />;
  const colorOf = (row, index) => row.color || PALETTE[index % PALETTE.length];
  const pie = rows.map((row, index) => {
    const share = percentOf(row.value, total);
    return {
      value: row.value, color: colorOf(row, index), focused: index === focus, onPress: () => setFocus(current => (current === index ? -1 : index)),
      text: !donut && share >= 7 ? `${share}%` : '',
    };
  });
  const picked = focus >= 0 ? rows[focus] : null;
  const legend = (
    <Legend items={rows.map((row, index) => ({ label: row.label, color: colorOf(row, index), value: `${format(row.value)} · ${percentOf(row.value, total)}%` }))} />
  );
  return (
    <View style={below ? { alignItems: 'center', gap: 14 } : s.donutRow}>
      <PieChart data={pie} radius={radius} donut={donut} innerRadius={donut ? radius * 0.64 : 0} innerCircleColor="#FFFFFF" focusOnPress isAnimated
        showText={!donut} textColor="#FFFFFF" textSize={12} fontWeight="700" labelsPosition="mid" strokeColor='var(--border-color)' strokeWidth={donut ? 0 : 2}
        centerLabelComponent={donut ? () => (
          <View style={{ alignItems: 'center' }}>
            <Text style={s.centreValue}>{picked ? `${percentOf(picked.value, total)}%` : centre?.value ?? format(total)}</Text>
            <Text style={s.centreLabel} numberOfLines={1}>{picked ? picked.label : centre?.label ?? 'total'}</Text>
          </View>
        ) : undefined} />
      {below ? <View style={{ alignSelf: 'stretch' }}>{legend}</View> : legend}
    </View>
  );
}

// Area chart over months, one line per series (tap a month to see its values).
export function TrendArea({ data, series }) {
  const rows = data || [];
  const [width, setWidth] = useState(0);
  const max = Math.max(...rows.flatMap(row => series.map(item => row[item.key] || 0)), 0);
  if (!max) return <EmptyChart icon="chart-areaspline" text="Nothing ordered, billed or paid in the last 12 months." />;
  const step = niceStep(max / 4);
  const plot = Math.max(width - 70, 200);
  const spacing = rows.length > 1 ? (plot - 28) / (rows.length - 1) : plot;
  const line = key => rows.map(row => ({ value: row[key] || 0, label: row.month }));
  const props = {};
  series.forEach((item, index) => {
    const n = index ? index + 1 : 1;
    props[n === 1 ? 'data' : `data${n}`] = line(item.key);
    props[`color${n}`] = item.color;
    props[`startFillColor${n}`] = item.color;
    props[`endFillColor${n}`] = item.color;
    props[`dataPointsColor${n}`] = item.color;
  });
  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <View style={s.keyRow}>
        {series.map(item => <View key={item.key} style={s.key}><View style={[s.dot, { backgroundColor: item.color }]} /><Text style={s.keyLabel}>{item.label}</Text></View>)}
      </View>
      {width ? (
        <LineChart {...props} areaChart curved height={210} width={plot} spacing={spacing} initialSpacing={14} endSpacing={14} thickness={2.5}
          startOpacity={0.28} endOpacity={0.02} dataPointsRadius={3.5} maxValue={step * 4} noOfSections={4} stepValue={step}
          yAxisThickness={0} xAxisThickness={1} xAxisColor='var(--muted-color)' rulesColor='var(--muted-color)' rulesType="solid" yAxisTextStyle={s.axis} xAxisLabelTextStyle={s.axis}
          formatYLabel={label => shortMoney(Number(label))} yAxisLabelWidth={52} isAnimated animationDuration={900} disableScroll
          pointerConfig={{
            pointerStripHeight: 200, pointerStripColor: 'var(--muted-color)', pointerStripWidth: 1, pointerColor: C.primary, radius: 5, pointerLabelWidth: 150, pointerLabelHeight: 96,
            autoAdjustPointerLabelPosition: true, shiftPointerLabelX: -70,
            pointerLabelComponent: items => (
              <View style={s.tip}>
                <Text style={s.tipTitle}>{items[0]?.label}</Text>
                {series.map((item, index) => (
                  <View key={item.key} style={s.legendRow}><View style={[s.dot, { backgroundColor: item.color }]} /><Text style={s.tipText}>{item.label}</Text><Text style={s.tipValue}>{shortMoney(items[index]?.value)}</Text></View>
                ))}
              </View>
            ),
          }} />
      ) : null}
    </View>
  );
}

// Payables by age: green when not due, darker reds the longer it is overdue.
export function AgeingBars({ data }) {
  const rows = data || [];
  const [width, setWidth] = useState(0);
  const max = Math.max(...rows.map(row => row.amount), 0);
  if (!max) return <EmptyChart icon="calendar-clock" text="Nothing owed to suppliers." />;
  const colors = ['#12B76A', '#FDB022', '#F79009', '#F04438', '#912018'];
  const step = niceStep(max / 4);
  const plot = Math.max(width - 70, 200);
  const slot = plot / rows.length;
  const barWidth = Math.min(slot * 0.55, 56);
  const bars = rows.map((row, index) => ({
    value: row.amount, label: row.label, frontColor: colors[index], spacing: slot - barWidth, labelWidth: slot,
    topLabelComponent: () => <Text style={[s.barTop, { width: slot, marginLeft: -(slot - barWidth) / 2 }]}>{row.amount ? shortMoney(row.amount) : ''}</Text>,
  }));
  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width ? (
        <BarChart data={bars} height={190} width={plot} barWidth={barWidth} initialSpacing={(slot - barWidth) / 2} endSpacing={0} roundedTop barBorderTopLeftRadius={6} barBorderTopRightRadius={6}
          maxValue={step * 4} noOfSections={4} stepValue={step} yAxisThickness={0} xAxisThickness={1} xAxisColor='var(--muted-color)' rulesColor='var(--muted-color)' rulesType="solid"
          yAxisTextStyle={s.axis} xAxisLabelTextStyle={s.axis} formatYLabel={label => shortMoney(Number(label))} yAxisLabelWidth={52} isAnimated disableScroll />
      ) : null}
    </View>
  );
}

// Per supplier: ordered, billed and paid in the period, side by side.
export function SupplierCompare({ data }) {
  const rows = (data || []).slice(0, 6);
  const max = Math.max(...rows.flatMap(row => [row.ordered, row.invoiced, row.paid]), 0);
  if (!max) return <EmptyChart icon="account-group-outline" text="No orders in this period." />;
  const series = [{ key: 'ordered', label: 'Ordered', color: 'var(--module-link)' }, { key: 'invoiced', label: 'Billed', color: '#2E90FA' }, { key: 'paid', label: 'Paid', color: '#12B76A' }];
  return (
    <View style={{ gap: 14 }}>
      <View style={s.keyRow}>{series.map(item => <View key={item.key} style={s.key}><View style={[s.dot, { backgroundColor: item.color }]} /><Text style={s.keyLabel}>{item.label}</Text></View>)}</View>
      {rows.map((row, index) => (
        <View key={String(row.supplierId)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 150 }}>
            <Text style={[s.legendLabel, { fontFamily: Fonts.FigtreeSemiBold }]} numberOfLines={1}>{index + 1}. {row.name}</Text>
            <Text style={s.subtitle}>{row.orders} PO{row.orders === 1 ? '' : 's'}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            {series.map(item => (
              <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[s.thinTrack]}><View style={[s.thinFill, { width: `${Math.max((row[item.key] / max) * 100, row[item.key] ? 2 : 0)}%`, backgroundColor: item.color }]} /></View>
                <Text style={s.barValue}>{shortMoney(row[item.key])}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

// Biggest balances owed, split into overdue (red) and not yet due (blue).
export function PayableBars({ data }) {
  const rows = data || [];
  const max = Math.max(...rows.map(row => row.balance), 0);
  if (!max) return <EmptyChart icon="cash-check" text="Nothing owed to suppliers." />;
  return (
    <View style={{ gap: 14, paddingTop: 4 }}>
      <View style={s.keyRow}>
        <View style={s.key}><View style={[s.dot, { backgroundColor: 'var(--red)' }]} /><Text style={s.keyLabel}>Overdue</Text></View>
        <View style={s.key}><View style={[s.dot, { backgroundColor: 'var(--blue)' }]} /><Text style={s.keyLabel}>Not yet due</Text></View>
      </View>
      {rows.map(row => {
        const overdue = Math.min(Math.max(row.overdue, 0), row.balance);
        return (
          <View key={String(row.supplierId)} style={{ gap: 6 }}>
            <View style={s.legendRow}>
              <Text style={[s.legendLabel, { fontFamily: Fonts.FigtreeSemiBold }]} numberOfLines={1}>{row.name}</Text>
              <Text style={s.legendValue}>{money(row.balance)}{overdue > 0 ? <Text style={{ color: '#B42318' }}>{`  · ${shortMoney(overdue)} overdue`}</Text> : null}</Text>
            </View>
            <View style={[s.track, { flexDirection: 'row', width: `${Math.max((row.balance / max) * 100, 4)}%` }]}>
              <View style={{ flex: overdue, backgroundColor: 'var(--red)' }} />
              <View style={{ flex: row.balance - overdue, backgroundColor: 'var(--blue)' }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

export const modeLabel = mode => PAYMENT_MODES.find(item => item.value === mode)?.label || mode;

const s = StyleSheet.create({
  card: { backgroundColor: 'var(--dropdown-bg)', borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'var(--module-field)', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.FigtreeBold, fontSize: 16, color: C.text },
  subtitle: { fontFamily: Fonts.FigtreeRegular, fontSize: 12, color: C.muted, marginTop: 1 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 34, gap: 8 },
  emptyText: { fontFamily: Fonts.FigtreeRegular, fontSize: 13, color: C.muted, textAlign: 'center' },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 22, paddingVertical: 4 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  legendValue: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 13, color: C.text },
  centreValue: { fontFamily: Fonts.FigtreeBold, fontSize: 22, color: C.text },
  centreLabel: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: C.muted, maxWidth: 90, textAlign: 'center' },
  barTop: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 10, color: 'var(--text-color)', marginBottom: 4, width: 60, textAlign: 'center', marginLeft: -14 },
  axis: { fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: C.muted },
  keyRow: { flexDirection: 'row', gap: 16, justifyContent: 'flex-end' },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  keyLabel: { fontFamily: Fonts.FigtreeMedium, fontSize: 13, color: 'var(--text-color)' },
  track: { height: 12, borderRadius: 6, backgroundColor: 'var(--module-field)', overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
  thinTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'var(--module-field)', overflow: 'hidden' },
  thinFill: { height: 8, borderRadius: 4 },
  barValue: { width: 56, fontFamily: Fonts.FigtreeSemiBold, fontSize: 11, color: 'var(--text-color)', textAlign: 'right' },
  tip: { backgroundColor: 'var(--module-field)', borderRadius: 10, padding: 10, gap: 4 },
  tipTitle: { fontFamily: Fonts.FigtreeBold, fontSize: 12, color: '#FFFFFF' },
  tipText: { flex: 1, fontFamily: Fonts.FigtreeRegular, fontSize: 11, color: '#D0D5DD' },
  tipValue: { fontFamily: Fonts.FigtreeSemiBold, fontSize: 11, color: '#FFFFFF' },
});
